/**
 * Pure phase/height machine for the Prenotazione Calendly embed shell.
 * DOM, widget boot, debounce/animation, and URL theming stay in adapters.
 */

/** Stable shell while Calendly boots / shows its internal spinner. */
export const BASE_HEIGHT_PX = 560;
/**
 * Ignore page_height below this until ready — spinner/empty frames are short
 * and caused the collapse-to-zero / too-short transitions.
 */
export const MIN_CONTENT_HEIGHT_PX = 500;
/** Month calendar shell (event_type_viewed). */
export const CALENDAR_HEIGHT_PX = 500;
/**
 * Time-slot list shell. Calendly has no named time-select event — we enter this
 * phase when page_height grows vs the first calendar report.
 */
export const TIME_SELECT_HEIGHT_PX = 400;
/** Reported growth over the calendar baseline ⇒ time list opened. */
export const TIME_SELECT_GROWTH_PX = 50;

export type CalendlyEmbedPhase =
	| "boot"
	| "calendar"
	| "time_select"
	| "invitee";

export type CalendlyEmbedPhaseState = {
	phase: CalendlyEmbedPhase;
	ready: boolean;
	/** First page_height while on the month calendar — baseline for growth detect. */
	calendarReported: number | null;
};

export const initialCalendlyEmbedPhaseState: CalendlyEmbedPhaseState = {
	phase: "boot",
	ready: false,
	calendarReported: null,
};

export type CalendlyEmbedPhaseEvent =
	| { type: "event_type_viewed" }
	| { type: "date_and_time_selected" }
	| { type: "page_height"; heightPx: number };

/** How the DOM adapter should treat a scheduled height. */
export type CalendlyEmbedHeightPolicy = "forced_shell" | "content";

export type CalendlyEmbedPhaseCommand =
	| { type: "noop" }
	| { type: "hold_base" }
	| {
			type: "schedule_height";
			heightPx: number;
			policy: CalendlyEmbedHeightPolicy;
	  };

export type CalendlyEmbedPhaseResult = {
	state: CalendlyEmbedPhaseState;
	command: CalendlyEmbedPhaseCommand;
};

function scheduleHeight(
	heightPx: number,
	policy: CalendlyEmbedHeightPolicy,
): CalendlyEmbedPhaseCommand {
	return { type: "schedule_height", heightPx, policy };
}

/**
 * Advance embed phase/height intent from a Calendly wire event.
 * Side-effect-free: callers apply `command` through a DOM adapter.
 */
export function transition(
	state: CalendlyEmbedPhaseState,
	event: CalendlyEmbedPhaseEvent,
): CalendlyEmbedPhaseResult {
	if (event.type === "event_type_viewed") {
		return {
			state: {
				phase: "calendar",
				ready: true,
				calendarReported: null,
			},
			command: scheduleHeight(CALENDAR_HEIGHT_PX, "forced_shell"),
		};
	}

	if (event.type === "date_and_time_selected") {
		return {
			state: { ...state, phase: "invitee" },
			command: { type: "noop" },
		};
	}

	const { heightPx } = event;

	if (state.phase === "calendar" || state.phase === "time_select") {
		if (!state.ready) {
			return { state, command: { type: "hold_base" } };
		}

		if (state.phase === "calendar") {
			if (state.calendarReported == null) {
				return {
					state: { ...state, calendarReported: heightPx },
					command: scheduleHeight(CALENDAR_HEIGHT_PX, "forced_shell"),
				};
			}
			if (heightPx >= state.calendarReported + TIME_SELECT_GROWTH_PX) {
				return {
					state: { ...state, phase: "time_select" },
					command: scheduleHeight(TIME_SELECT_HEIGHT_PX, "forced_shell"),
				};
			}
			return {
				state,
				command: scheduleHeight(CALENDAR_HEIGHT_PX, "forced_shell"),
			};
		}

		// time_select: shrink back to calendar if Calendly reports near baseline.
		const baseline = state.calendarReported;
		if (
			baseline != null &&
			heightPx <= baseline + TIME_SELECT_GROWTH_PX / 2
		) {
			return {
				state: { ...state, phase: "calendar" },
				command: scheduleHeight(CALENDAR_HEIGHT_PX, "forced_shell"),
			};
		}
		return {
			state,
			command: scheduleHeight(TIME_SELECT_HEIGHT_PX, "forced_shell"),
		};
	}

	// boot / invitee: never collapse — skip zero/tiny frames from Calendly boot.
	if (heightPx < MIN_CONTENT_HEIGHT_PX) {
		return { state, command: { type: "noop" } };
	}

	if (!state.ready) {
		return { state, command: { type: "hold_base" } };
	}

	return {
		state,
		command: scheduleHeight(heightPx, "content"),
	};
}
