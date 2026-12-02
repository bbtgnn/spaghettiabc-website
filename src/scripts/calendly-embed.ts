import { waapi } from "animejs";
import {
	BASE_HEIGHT_PX,
	initialCalendlyEmbedPhaseState,
	MIN_CONTENT_HEIGHT_PX,
	transition,
	type CalendlyEmbedHeightPolicy,
	type CalendlyEmbedPhaseCommand,
	type CalendlyEmbedPhaseEvent,
	type CalendlyEmbedPhaseState,
} from "../utils/calendly-embed-phase.ts";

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

type HostState = HTMLElement & {
	__calendlyHeightAnim?: HeightAnim;
	/** True after the first successful reveal — never show spinner again. */
	__calendlyRevealed?: boolean;
	__calendlyPendingHeight?: number | null;
	__calendlyPendingPolicy?: CalendlyEmbedHeightPolicy | null;
	__calendlyHeightTimer?: ReturnType<typeof setTimeout> | null;
	__calendlyTargetHeight?: number | null;
	__calendlyHeightGen?: number;
	__calendlyPhaseState?: CalendlyEmbedPhaseState;
};

declare global {
	interface Window {
		Calendly?: {
			initInlineWidget: (opts: {
				url: string;
				parentElement: HTMLElement;
				resize?: boolean;
			}) => void;
		};
		__spaghettiBootCalendly?: (
			root?: ParentNode,
			opts?: { force?: boolean },
		) => void;
		__spaghettiCalendlyMsgBound?: boolean;
		__spaghettiCalendlyColorWatch?: boolean;
	}
}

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

function revealReady(host: HostState) {
	host.__calendlyRevealed = true;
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

function clearHeightDebounce(host: HostState) {
	if (host.__calendlyHeightTimer) {
		clearTimeout(host.__calendlyHeightTimer);
		host.__calendlyHeightTimer = null;
	}
}

function applyHostHeight(host: HostState, heightPx: number) {
	const target = Math.ceil(heightPx + HEIGHT_BUFFER_PX);
	const from = host.getBoundingClientRect().height || BASE_HEIGHT_PX;

	// Capture current height before cancel — WAAPI cancel can revert styles.
	const prev = host.__calendlyHeightAnim;
	prev?.commitStyles?.();
	prev?.pause?.();
	prev?.cancel?.();

	host.__calendlyTargetHeight = heightPx;
	const gen = (host.__calendlyHeightGen ?? 0) + 1;
	host.__calendlyHeightGen = gen;
	const firstReveal = !host.__calendlyRevealed;

	const finish = () => {
		if (host.__calendlyHeightGen !== gen) return;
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
	host.__calendlyHeightAnim = anim;
	anim.then?.(() => finish());
}

/** Debounce rapid page_height bursts; animate once to the latest value. */
function scheduleHostHeight(
	host: HostState,
	heightPx: number,
	policy: CalendlyEmbedHeightPolicy,
) {
	host.__calendlyPendingHeight = heightPx;
	host.__calendlyPendingPolicy = policy;
	clearHeightDebounce(host);
	host.__calendlyHeightTimer = setTimeout(() => {
		host.__calendlyHeightTimer = null;
		const target = host.__calendlyPendingHeight;
		const pendingPolicy = host.__calendlyPendingPolicy ?? "content";
		host.__calendlyPendingHeight = null;
		host.__calendlyPendingPolicy = null;
		if (target == null) return;
		if (pendingPolicy === "content" && target < MIN_CONTENT_HEIGHT_PX) {
			return;
		}
		if (host.__calendlyTargetHeight === target) {
			revealReady(host);
			return;
		}
		applyHostHeight(host, target);
	}, HEIGHT_DEBOUNCE_MS);
}

function applyPhaseCommand(host: HostState, command: CalendlyEmbedPhaseCommand) {
	if (command.type === "noop") return;
	if (command.type === "hold_base") {
		host.style.height = `${BASE_HEIGHT_PX}px`;
		return;
	}
	scheduleHostHeight(host, command.heightPx, command.policy);
}

function dispatchPhaseEvent(host: HostState, event: CalendlyEmbedPhaseEvent) {
	const current = host.__calendlyPhaseState ?? initialCalendlyEmbedPhaseState;
	const { state, command } = transition(current, event);
	host.__calendlyPhaseState = state;
	applyPhaseCommand(host, command);
}

/** CSS color → Calendly hex (no #). Supports #rgb / #rrggbb / rgb[a](). */
function cssColorToCalendlyHex(raw: string, fallback: string) {
	const value = raw.trim();
	if (!value) return fallback;

	const hex = value.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
	if (hex) {
		const body = hex[1];
		if (body.length === 3) {
			return body
				.split("")
				.map((ch) => `${ch}${ch}`)
				.join("")
				.toLowerCase();
		}
		return body.toLowerCase();
	}

	const rgb = value.match(
		/^rgba?\(\s*([\d.]+)\s*[, ]\s*([\d.]+)\s*[, ]\s*([\d.]+)/i,
	);
	if (rgb) {
		const toHex = (n: string) =>
			Math.max(0, Math.min(255, Math.round(Number(n))))
				.toString(16)
				.padStart(2, "0");
		return `${toHex(rgb[1])}${toHex(rgb[2])}${toHex(rgb[3])}`;
	}

	return fallback;
}

function liveSiteColors() {
	const styles = getComputedStyle(document.documentElement);
	return {
		primary: cssColorToCalendlyHex(
			styles.getPropertyValue("--accent"),
			"c43c2c",
		),
		text: cssColorToCalendlyHex(styles.getPropertyValue("--ink"), "101010"),
	};
}

function withLiveCalendlyColors(raw: string) {
	try {
		const parsed = new URL(raw);
		const { primary, text } = liveSiteColors();
		parsed.searchParams.set("primary_color", primary);
		parsed.searchParams.set("text_color", text);
		return parsed.toString();
	} catch {
		return raw;
	}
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
		const host = node as HostState;
		const baseUrl = host.dataset.url;
		if (!baseUrl) return;

		if (!opts.force && host.dataset.calendlyBooted === "1") return;

		const embedUrl = withLiveCalendlyColors(baseUrl);
		host.dataset.url = embedUrl;

		const spinner = host.querySelector("[data-calendly-spinner]");

		host.replaceChildren();
		if (spinner instanceof HTMLElement) {
			host.appendChild(spinner);
		}
		showSpinner(host);

		clearHeightDebounce(host);
		host.classList.add("is-enhancing");
		host.classList.remove("is-ready");
		host.__calendlyRevealed = false;
		host.__calendlyPhaseState = { ...initialCalendlyEmbedPhaseState };
		host.__calendlyPendingHeight = null;
		host.__calendlyPendingPolicy = null;
		host.__calendlyTargetHeight = null;
		host.__calendlyHeightGen = (host.__calendlyHeightGen ?? 0) + 1;
		host.style.height = `${BASE_HEIGHT_PX}px`;

		// resize:false — we own height; avoid Calendly’s instant snaps.
		calendly.initInlineWidget({
			url: embedUrl,
			parentElement: host,
			resize: false,
		});
		lockIframeScroll(host);
		host.dataset.calendlyBooted = "1";
	});
}

/** DEV palette / ink changes → rebuild embed with new Calendly colors. */
if (!window.__spaghettiCalendlyColorWatch) {
	window.__spaghettiCalendlyColorWatch = true;
	const root = document.documentElement;
	let lastKey = `${root.getAttribute("data-palette")}|${root.getAttribute("data-ink")}`;
	new MutationObserver(() => {
		const nextKey = `${root.getAttribute("data-palette")}|${root.getAttribute("data-ink")}`;
		if (nextKey === lastKey) return;
		lastKey = nextKey;
		if (!document.querySelector("[data-calendly-embed]")) return;
		window.__spaghettiBootCalendly?.(document, { force: true });
	}).observe(root, {
		attributes: true,
		attributeFilter: ["data-palette", "data-ink"],
	});
}

if (!window.__spaghettiCalendlyMsgBound) {
	window.__spaghettiCalendlyMsgBound = true;
	window.addEventListener("message", (e) => {
		if (!isCalendlyOrigin(e.origin)) return;
		if (!isCalendlyEvent(e.data)) return;

		const eventName = e.data.event;

		if (eventName === "calendly.event_type_viewed") {
			document.querySelectorAll("[data-calendly-embed]").forEach((node) => {
				if (node instanceof HTMLElement) {
					dispatchPhaseEvent(node as HostState, {
						type: "event_type_viewed",
					});
				}
			});
			return;
		}

		if (eventName === "calendly.date_and_time_selected") {
			document.querySelectorAll("[data-calendly-embed]").forEach((node) => {
				if (node instanceof HTMLElement) {
					dispatchPhaseEvent(node as HostState, {
						type: "date_and_time_selected",
					});
				}
			});
			return;
		}

		if (eventName === "calendly.page_height") {
			const heightPx = parseHeightPx(e.data.payload?.height);
			if (!heightPx) return;
			document.querySelectorAll("[data-calendly-embed]").forEach((node) => {
				if (node instanceof HTMLElement) {
					dispatchPhaseEvent(node as HostState, {
						type: "page_height",
						heightPx,
					});
				}
			});
		}
	});
}

window.__spaghettiBootCalendly = bootEmbeds;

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
