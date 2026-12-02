import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	CALENDAR_HEIGHT_PX,
	initialCalendlyEmbedPhaseState,
	TIME_SELECT_GROWTH_PX,
	TIME_SELECT_HEIGHT_PX,
	transition,
	type CalendlyEmbedPhaseState,
} from "./calendly-embed-phase.ts";

function calendarReady(
	calendarReported: number | null = null,
): CalendlyEmbedPhaseState {
	return {
		phase: "calendar",
		ready: true,
		calendarReported,
	};
}

describe("calendly-embed-phase transition", () => {
	it("event_type_viewed → calendar shell at forced height", () => {
		const { state, command } = transition(initialCalendlyEmbedPhaseState, {
			type: "event_type_viewed",
		});
		assert.deepEqual(state, {
			phase: "calendar",
			ready: true,
			calendarReported: null,
		});
		assert.deepEqual(command, {
			type: "schedule_height",
			heightPx: CALENDAR_HEIGHT_PX,
			policy: "forced_shell",
		});
	});

	it("date_and_time_selected → invitee with no height command", () => {
		const { state, command } = transition(calendarReady(640), {
			type: "date_and_time_selected",
		});
		assert.equal(state.phase, "invitee");
		assert.equal(state.ready, true);
		assert.equal(state.calendarReported, 640);
		assert.deepEqual(command, { type: "noop" });
	});

	it("records first calendar page_height as growth baseline", () => {
		const { state, command } = transition(calendarReady(null), {
			type: "page_height",
			heightPx: 640,
		});
		assert.equal(state.calendarReported, 640);
		assert.equal(state.phase, "calendar");
		assert.deepEqual(command, {
			type: "schedule_height",
			heightPx: CALENDAR_HEIGHT_PX,
			policy: "forced_shell",
		});
	});

	it("calendar growth → time_select shell", () => {
		const baseline = 640;
		const { state, command } = transition(calendarReady(baseline), {
			type: "page_height",
			heightPx: baseline + TIME_SELECT_GROWTH_PX,
		});
		assert.equal(state.phase, "time_select");
		assert.deepEqual(command, {
			type: "schedule_height",
			heightPx: TIME_SELECT_HEIGHT_PX,
			policy: "forced_shell",
		});
	});

	it("time_select shrink near baseline → calendar", () => {
		const baseline = 640;
		const fromTimeSelect: CalendlyEmbedPhaseState = {
			phase: "time_select",
			ready: true,
			calendarReported: baseline,
		};
		const { state, command } = transition(fromTimeSelect, {
			type: "page_height",
			heightPx: baseline + TIME_SELECT_GROWTH_PX / 2,
		});
		assert.equal(state.phase, "calendar");
		assert.deepEqual(command, {
			type: "schedule_height",
			heightPx: CALENDAR_HEIGHT_PX,
			policy: "forced_shell",
		});
	});

	it("boot ignores tiny page_height; holds base for real height before ready", () => {
		const tiny = transition(initialCalendlyEmbedPhaseState, {
			type: "page_height",
			heightPx: 120,
		});
		assert.deepEqual(tiny.command, { type: "noop" });

		const held = transition(initialCalendlyEmbedPhaseState, {
			type: "page_height",
			heightPx: 700,
		});
		assert.deepEqual(held.command, { type: "hold_base" });
		assert.equal(held.state.phase, "boot");
	});

	it("invitee schedules reported content height", () => {
		const invitee: CalendlyEmbedPhaseState = {
			phase: "invitee",
			ready: true,
			calendarReported: 640,
		};
		const { command } = transition(invitee, {
			type: "page_height",
			heightPx: 920,
		});
		assert.deepEqual(command, {
			type: "schedule_height",
			heightPx: 920,
			policy: "content",
		});
	});
});
