import { waapi } from "animejs";
import {
	cookieGatedCalendlyEmbedBoot,
	type CalendlyEmbedBootConsent,
} from "../utils/calendly-embed/consent.ts";
import {
	resolveCalendlyEmbedHost,
	type CalendlyEmbedHostFrame,
} from "../utils/calendly-embed/host.ts";
import {
	BASE_HEIGHT_PX,
	initialCalendlyEmbedPhaseState,
	MIN_CONTENT_HEIGHT_PX,
	transition,
	type CalendlyEmbedHeightPolicy,
	type CalendlyEmbedPhaseCommand,
	type CalendlyEmbedPhaseEvent,
	type CalendlyEmbedPhaseState,
} from "../utils/calendly-embed/phase.ts";
import {
	buildCalendlyEmbedUrl,
	CALENDLY_FALLBACK_PRIMARY_COLOR,
	CALENDLY_FALLBACK_TEXT_COLOR,
	cssColorToCalendlyHex,
} from "../utils/calendly-embed/url.ts";

/** Production boot consent — cookie-gated after SSR stamp (backlog §7). */
const bootConsent: CalendlyEmbedBootConsent = cookieGatedCalendlyEmbedBoot;

const SCRIPT_SRC = "https://assets.calendly.com/assets/external/widget.js";
/** Wait for Calendly height to settle before animating. */
const HEIGHT_DEBOUNCE_MS = 160;
/** Extra px so the iframe never undershoots and shows an inner scrollbar. */
const HEIGHT_BUFFER_PX = 8;

const reduceMotion = window.matchMedia(
	"(prefers-reduced-motion: reduce)",
).matches;

type HeightAnim = {
	cancel?: () => void;
	pause?: () => void;
	commitStyles?: () => void;
	then?: (onFulfilled?: () => void) => Promise<unknown>;
};

/** Per-host runtime — kept off the element so the DOM adapter owns the state. */
type HostRuntime = {
	heightAnim?: HeightAnim;
	/** True after the first successful reveal — never show spinner again. */
	revealed?: boolean;
	pendingHeight?: number | null;
	pendingPolicy?: CalendlyEmbedHeightPolicy | null;
	heightTimer?: ReturnType<typeof setTimeout> | null;
	targetHeight?: number | null;
	heightGen?: number;
	phaseState?: CalendlyEmbedPhaseState;
};

const hostRuntime = new WeakMap<HTMLElement, HostRuntime>();

function runtimeOf(host: HTMLElement): HostRuntime {
	let runtime = hostRuntime.get(host);
	if (!runtime) {
		runtime = {};
		hostRuntime.set(host, runtime);
	}
	return runtime;
}

declare global {
	interface Window {
		Calendly?: {
			initInlineWidget: (opts: {
				url: string;
				parentElement: HTMLElement;
				resize?: boolean;
			}) => void;
		};
	}
}

/** Module-scoped boot guards (ES module is a singleton). */
let messageListenerBound = false;
let colorWatchBound = false;

function isCalendlyOrigin(origin: string) {
	if (!origin) return false;
	try {
		const { protocol, hostname } = new URL(origin);
		return (
			protocol === "https:" &&
			(hostname === "calendly.com" || hostname.endsWith(".calendly.com"))
		);
	} catch {
		return false;
	}
}

function isCalendlyEvent(
	data: unknown,
): data is { event: string; payload?: { height?: string } } {
	return (
		!!data &&
		typeof data === "object" &&
		"event" in data &&
		typeof (data as { event: unknown }).event === "string" &&
		(data as { event: string }).event.startsWith("calendly.")
	);
}

function createSpinner(host: HTMLElement) {
	const el = document.createElement("div");
	el.className = "calendly-embed__spinner";
	el.dataset.calendlySpinner = "";
	el.setAttribute("role", "status");
	el.innerHTML =
		'<span class="calendly-embed__spinner-ring" aria-hidden="true"></span>' +
		'<span class="calendly-embed__spinner-label">Caricamento prenotazione…</span>';
	host.appendChild(el);
	return el;
}

function showSpinner(host: HTMLElement) {
	const existing = host.querySelector("[data-calendly-spinner]");
	let spinner: HTMLElement;
	if (existing instanceof HTMLElement) {
		spinner = existing;
		if (!spinner.isConnected) {
			host.appendChild(spinner);
		}
	} else {
		spinner = createSpinner(host);
	}
	spinner.hidden = false;
	spinner.setAttribute("aria-hidden", "false");
}

function hideSpinner(host: HTMLElement) {
	const spinner = host.querySelector("[data-calendly-spinner]");
	if (!(spinner instanceof HTMLElement)) return;
	spinner.hidden = true;
	spinner.setAttribute("aria-hidden", "true");
}

function lockIframeScroll(host: HTMLElement) {
	host.querySelectorAll("iframe").forEach((iframe) => {
		iframe.setAttribute("scrolling", "no");
		iframe.style.overflow = "hidden";
	});
}

function revealReady(host: HTMLElement) {
	const runtime = runtimeOf(host);
	runtime.revealed = true;
	host.classList.add("is-ready");
	host.classList.remove("is-enhancing");
	hideSpinner(host);
	lockIframeScroll(host);
}

function parseHeightPx(raw: string | undefined) {
	if (!raw) return null;
	const n = Number.parseFloat(raw);
	return Number.isFinite(n) && n > 0 ? n : null;
}

function clearHeightDebounce(host: HTMLElement) {
	const runtime = runtimeOf(host);
	if (runtime.heightTimer) {
		clearTimeout(runtime.heightTimer);
		runtime.heightTimer = null;
	}
}

function applyHostHeight(host: HTMLElement, heightPx: number) {
	const runtime = runtimeOf(host);
	const target = Math.ceil(heightPx + HEIGHT_BUFFER_PX);
	const from = host.getBoundingClientRect().height || BASE_HEIGHT_PX;

	// Capture current height before cancel — WAAPI cancel can revert styles.
	const prev = runtime.heightAnim;
	prev?.commitStyles?.();
	prev?.pause?.();
	prev?.cancel?.();

	runtime.targetHeight = heightPx;
	const gen = (runtime.heightGen ?? 0) + 1;
	runtime.heightGen = gen;
	const firstReveal = !runtime.revealed;

	const finish = () => {
		if (runtime.heightGen !== gen) return;
		host.style.height = `${target}px`;
		revealReady(host);
	};

	if (reduceMotion || Math.abs(from - target) < 1) {
		finish();
		return;
	}

	// Spinner only on the initial boot reveal — not on in-iframe step changes.
	if (firstReveal) {
		showSpinner(host);
		host.classList.remove("is-ready");
		host.classList.add("is-enhancing");
	}

	host.style.height = `${from}px`;
	const anim = waapi.animate(host, {
		height: target,
		duration: 450,
		ease: "inOutQuad",
		onComplete: finish,
	}) as HeightAnim;
	runtime.heightAnim = anim;
	anim.then?.(() => finish());
}

/** Debounce rapid page_height bursts; animate once to the latest value. */
function scheduleHostHeight(
	host: HTMLElement,
	heightPx: number,
	policy: CalendlyEmbedHeightPolicy,
) {
	const runtime = runtimeOf(host);
	runtime.pendingHeight = heightPx;
	runtime.pendingPolicy = policy;
	clearHeightDebounce(host);
	runtime.heightTimer = setTimeout(() => {
		runtime.heightTimer = null;
		const target = runtime.pendingHeight;
		const pendingPolicy = runtime.pendingPolicy ?? "content";
		runtime.pendingHeight = null;
		runtime.pendingPolicy = null;
		if (target == null) return;
		if (pendingPolicy === "content" && target < MIN_CONTENT_HEIGHT_PX) {
			return;
		}
		if (runtime.targetHeight === target) {
			revealReady(host);
			return;
		}
		applyHostHeight(host, target);
	}, HEIGHT_DEBOUNCE_MS);
}

function applyPhaseCommand(host: HTMLElement, command: CalendlyEmbedPhaseCommand) {
	if (command.type === "noop") return;
	if (command.type === "hold_base") {
		host.style.height = `${BASE_HEIGHT_PX}px`;
		return;
	}
	scheduleHostHeight(host, command.heightPx, command.policy);
}

function dispatchPhaseEvent(host: HTMLElement, event: CalendlyEmbedPhaseEvent) {
	const runtime = runtimeOf(host);
	const current = runtime.phaseState ?? initialCalendlyEmbedPhaseState;
	const { state, command } = transition(current, event);
	runtime.phaseState = state;
	applyPhaseCommand(host, command);
}

/** Snapshot hosts + their iframe windows for source-scoped message routing. */
function listEmbedHostFrames(root: ParentNode = document): CalendlyEmbedHostFrame[] {
	const frames: CalendlyEmbedHostFrame[] = [];
	root.querySelectorAll("[data-calendly-embed]").forEach((node) => {
		if (!(node instanceof HTMLElement)) return;
		const iframe = node.querySelector("iframe");
		frames.push({
			host: node,
			frameWindow: iframe?.contentWindow ?? null,
		});
	});
	return frames;
}

function liveSiteColors() {
	const styles = getComputedStyle(document.documentElement);
	return {
		primaryColor: cssColorToCalendlyHex(
			styles.getPropertyValue("--accent"),
			CALENDLY_FALLBACK_PRIMARY_COLOR,
		),
		textColor: cssColorToCalendlyHex(
			styles.getPropertyValue("--ink"),
			CALENDLY_FALLBACK_TEXT_COLOR,
		),
	};
}

/**
 * Progressive enhancement:
 * - SSR iframe stays visible until Calendly widget.js is ready (this function).
 * - Then replace with initInlineWidget + height/phase behaviour.
 * - Force reboot (DEV palette/ink): wipe to spinner immediately.
 */
function bootEmbeds(root: ParentNode = document, opts: { force?: boolean } = {}) {
	const calendly = window.Calendly;
	if (!calendly?.initInlineWidget) return;

	root.querySelectorAll("[data-calendly-embed]").forEach((node) => {
		if (!(node instanceof HTMLElement)) return;
		const baseUrl = node.dataset.url;
		if (!baseUrl) return;

		if (!opts.force && node.dataset.calendlyBooted === "1") return;
		if (!bootConsent.mayEnhance(node)) return;

		const embedUrl = buildCalendlyEmbedUrl(baseUrl, liveSiteColors());
		node.dataset.url = embedUrl;

		const spinner = node.querySelector("[data-calendly-spinner]");

		node.replaceChildren();
		if (spinner instanceof HTMLElement) {
			node.appendChild(spinner);
		}
		showSpinner(node);

		const runtime = runtimeOf(node);
		clearHeightDebounce(node);
		node.classList.add("is-enhancing");
		node.classList.remove("is-ready");
		runtime.revealed = false;
		runtime.phaseState = { ...initialCalendlyEmbedPhaseState };
		runtime.pendingHeight = null;
		runtime.pendingPolicy = null;
		runtime.targetHeight = null;
		runtime.heightGen = (runtime.heightGen ?? 0) + 1;
		node.style.height = `${BASE_HEIGHT_PX}px`;

		// resize:false — we own height; avoid Calendly’s instant snaps.
		calendly.initInlineWidget({
			url: embedUrl,
			parentElement: node,
			resize: false,
		});
		lockIframeScroll(node);
		node.dataset.calendlyBooted = "1";
	});
}

/** DEV palette / ink changes → rebuild embed with new Calendly colors. */
if (!colorWatchBound) {
	colorWatchBound = true;
	const root = document.documentElement;
	let lastKey = `${root.getAttribute("data-palette")}|${root.getAttribute("data-ink")}`;
	new MutationObserver(() => {
		const nextKey = `${root.getAttribute("data-palette")}|${root.getAttribute("data-ink")}`;
		if (nextKey === lastKey) return;
		lastKey = nextKey;
		if (!document.querySelector("[data-calendly-embed]")) return;
		bootEmbeds(document, { force: true });
	}).observe(root, {
		attributes: true,
		attributeFilter: ["data-palette", "data-ink"],
	});
}

if (!messageListenerBound) {
	messageListenerBound = true;
	window.addEventListener("message", (e) => {
		if (!isCalendlyOrigin(e.origin)) return;
		if (!isCalendlyEvent(e.data)) return;

		const host = resolveCalendlyEmbedHost(listEmbedHostFrames(), e.source);
		if (!host) return;

		const eventName = e.data.event;

		if (eventName === "calendly.event_type_viewed") {
			dispatchPhaseEvent(host, { type: "event_type_viewed" });
			return;
		}

		if (eventName === "calendly.date_and_time_selected") {
			dispatchPhaseEvent(host, { type: "date_and_time_selected" });
			return;
		}

		if (eventName === "calendly.page_height") {
			const heightPx = parseHeightPx(e.data.payload?.height);
			if (!heightPx) return;
			dispatchPhaseEvent(host, { type: "page_height", heightPx });
		}
	});
}

function anyHostMayEnhance(root: ParentNode = document): boolean {
	let found = false;
	root.querySelectorAll("[data-calendly-embed]").forEach((node) => {
		if (found) return;
		if (node instanceof HTMLElement && bootConsent.mayEnhance(node)) {
			found = true;
		}
	});
	return found;
}

/** Do not fetch widget.js until at least one host is consented. */
if (anyHostMayEnhance()) {
	const existing = document.querySelector(`script[src="${SCRIPT_SRC}"]`);
	if (existing) {
		if (window.Calendly) bootEmbeds();
		else existing.addEventListener("load", () => bootEmbeds());
	} else {
		const script = document.createElement("script");
		script.src = SCRIPT_SRC;
		script.async = true;
		script.addEventListener("load", () => bootEmbeds());
		document.head.appendChild(script);
	}
}
