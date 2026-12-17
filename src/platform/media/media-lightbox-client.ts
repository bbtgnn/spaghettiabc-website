type Slide = { src: string; alt: string; caption: string };

function bindLightbox(parts: {
	root: HTMLElement;
	dialog: HTMLDialogElement;
	img: HTMLImageElement;
	caption: HTMLElement;
	status: HTMLElement;
	live: HTMLElement;
	btnClose: HTMLButtonElement;
	btnPrev: HTMLButtonElement;
	btnNext: HTMLButtonElement;
	positionTemplate: string;
}) {
	const {
		root,
		dialog,
		img,
		caption,
		status,
		live,
		btnClose,
		btnPrev,
		btnNext,
		positionTemplate,
	} = parts;
	let lastFocused: HTMLElement | null = null;
	let slides: Slide[] = [];
	let index = 0;

	function slideSrc(el: HTMLImageElement): string {
		const full = el.getAttribute("data-media-full-src")?.trim();
		if (full) return full;
		return (el.currentSrc || el.src || "").trim();
	}

	function slideCaption(el: HTMLImageElement): string {
		const override = el.getAttribute("data-media-caption")?.trim();
		if (override) return override;
		const figure = el.closest("figure");
		const figcaption = figure?.querySelector("figcaption");
		const fromFigure = figcaption?.textContent?.trim();
		if (fromFigure) return fromFigure;
		return (el.alt || "").trim();
	}

	function shouldSkip(el: HTMLImageElement): boolean {
		if (root.contains(el)) return true;
		if (el.classList.contains("emdash-image--dark")) return true;
		if (el.hasAttribute("data-media-no-lightbox")) return true;
		if (el.closest("[data-media-no-lightbox]")) return true;
		return !slideSrc(el);
	}

	function slidesFromRoot(mediaRoot: Element): Slide[] {
		return Array.from(mediaRoot.querySelectorAll("img"))
			.filter((node): node is HTMLImageElement => node instanceof HTMLImageElement)
			.filter((el) => !shouldSkip(el))
			.map((el) => ({
				src: slideSrc(el),
				alt: (el.alt || "").trim(),
				caption: slideCaption(el),
			}));
	}

	function findClickedImage(target: Element): HTMLImageElement | null {
		if (target instanceof HTMLImageElement) return target;
		const wrapped = target.closest("a")?.querySelector(":scope > img");
		if (wrapped instanceof HTMLImageElement) return wrapped;
		return null;
	}

	/** Resolve a lightbox image from a keyboard focus target (img or wrapping link). */
	function findKeyboardImage(target: Element): HTMLImageElement | null {
		if (target instanceof HTMLImageElement) return target;
		if (target instanceof HTMLAnchorElement) {
			const wrapped = target.querySelector(":scope > img");
			if (wrapped instanceof HTMLImageElement) return wrapped;
		}
		return null;
	}

	function formatPosition(n: number, m: number): string {
		return positionTemplate
			.replaceAll("{n}", String(n))
			.replaceAll("{m}", String(m));
	}

	function renderSlide() {
		const slide = slides[index];
		if (!slide) return;
		img.src = slide.src;
		img.alt = slide.alt;
		const showCaption = Boolean(slide.caption);
		caption.hidden = !showCaption;
		caption.textContent = showCaption ? slide.caption : "";
		const showNav = slides.length > 1;
		btnPrev.hidden = !showNav;
		btnNext.hidden = !showNav;

		const position = formatPosition(index + 1, slides.length);
		status.hidden = !showNav;
		status.textContent = showNav ? position : "";
		const desc = slide.caption || slide.alt;
		live.textContent = desc ? `${position}. ${desc}` : position;
	}

	function openAt(mediaRoot: Element, startImg: HTMLImageElement) {
		const imgs = Array.from(mediaRoot.querySelectorAll("img")).filter(
			(node): node is HTMLImageElement =>
				node instanceof HTMLImageElement && !shouldSkip(node),
		);
		slides = slidesFromRoot(mediaRoot);
		if (!slides.length) return;

		const startIndex = imgs.indexOf(startImg);
		index = startIndex >= 0 ? startIndex : 0;
		lastFocused =
			document.activeElement instanceof HTMLElement
				? document.activeElement
				: null;
		renderSlide();
		dialog.showModal();
		btnClose.focus({ preventScroll: true });
	}

	function close() {
		if (dialog.open) dialog.close();
		img.removeAttribute("src");
		caption.hidden = true;
		caption.textContent = "";
		status.hidden = true;
		status.textContent = "";
		live.textContent = "";
		if (lastFocused) {
			lastFocused.focus({ preventScroll: true });
		}
		lastFocused = null;
		slides = [];
		index = 0;
	}

	function step(delta: number) {
		if (slides.length < 2) return;
		index = (index + delta + slides.length) % slides.length;
		renderSlide();
	}

	function tryOpenFrom(target: Element, event: Event) {
		const clicked = findClickedImage(target);
		if (!clicked) return false;

		const mediaRoot = clicked.closest("[data-media-root]");
		if (!mediaRoot) return false;
		if (shouldSkip(clicked)) return false;

		event.preventDefault();
		openAt(mediaRoot, clicked);
		return true;
	}

	/** Unlinked images need a tab stop; links already provide one. */
	function enhanceKeyboardTargets() {
		for (const mediaRoot of document.querySelectorAll("[data-media-root]")) {
			for (const node of mediaRoot.querySelectorAll("img")) {
				if (!(node instanceof HTMLImageElement)) continue;
				if (shouldSkip(node)) continue;
				if (node.closest("a[href], button")) continue;
				node.tabIndex = 0;
			}
		}
	}

	enhanceKeyboardTargets();

	document.addEventListener("click", (event) => {
		const target = event.target;
		if (!(target instanceof Element)) return;
		if (root.contains(target)) return;
		tryOpenFrom(target, event);
	});

	document.addEventListener("keydown", (event) => {
		if (event.key !== "Enter" && event.key !== " ") return;
		if (event.defaultPrevented) return;
		const target = event.target;
		if (!(target instanceof Element)) return;
		if (root.contains(target)) return;

		const imgTarget = findKeyboardImage(target);
		if (!imgTarget) return;
		// Linked images: Enter matches click (open lightbox). Space on <a>
		// normally scrolls — only treat Space as open when focus is on the img.
		if (
			event.key === " " &&
			target instanceof HTMLAnchorElement
		) {
			return;
		}

		tryOpenFrom(imgTarget, event);
	});

	btnClose.addEventListener("click", () => close());
	btnPrev.addEventListener("click", () => step(-1));
	btnNext.addEventListener("click", () => step(1));

	dialog.addEventListener("click", (event) => {
		if (event.target === dialog) close();
	});

	dialog.addEventListener("cancel", (event) => {
		event.preventDefault();
		close();
	});

	dialog.addEventListener("keydown", (event) => {
		if (!dialog.open) return;
		if (event.key === "ArrowLeft") {
			event.preventDefault();
			step(-1);
			return;
		}
		if (event.key === "ArrowRight") {
			event.preventDefault();
			step(1);
		}
	});
}

/** Bind the Base-mounted lightbox dialog when the page has a media root. */
export function initMediaLightbox() {
	const root = document.querySelector("[data-media-lightbox-root]");
	const dialog = document.querySelector("[data-media-lightbox-dialog]");
	const img = document.querySelector("[data-media-lightbox-img]");
	const caption = document.querySelector("[data-media-lightbox-caption]");
	const status = document.querySelector("[data-media-lightbox-status]");
	const live = document.querySelector("[data-media-lightbox-live]");
	const btnClose = document.querySelector("[data-media-lightbox-close]");
	const btnPrev = document.querySelector("[data-media-lightbox-prev]");
	const btnNext = document.querySelector("[data-media-lightbox-next]");

	if (
		root instanceof HTMLElement &&
		dialog instanceof HTMLDialogElement &&
		img instanceof HTMLImageElement &&
		caption instanceof HTMLElement &&
		status instanceof HTMLElement &&
		live instanceof HTMLElement &&
		btnClose instanceof HTMLButtonElement &&
		btnPrev instanceof HTMLButtonElement &&
		btnNext instanceof HTMLButtonElement
	) {
		const positionTemplate =
			root.getAttribute("data-media-lightbox-position-template")?.trim() ||
			"{n} of {m}";
		bindLightbox({
			root,
			dialog,
			img,
			caption,
			status,
			live,
			btnClose,
			btnPrev,
			btnNext,
			positionTemplate,
		});
	}
}
