// The Cook machine (pure; no React, no backend): where the cook is, its timers and the dinner's
// dish queue. Timers keep a wall-clock end and derive what is left from the clock, so a tab that
// slept or a phone that locked loses nothing (decision cook-timers-wall-clock). Timer ids carry
// their dish, so a rice timer started before the curry keeps running, still named, after the
// handoff (decision one-dish-at-a-time-cook). Mirrors native CookView.swift + CookTimers.swift.
import { formatClock, type StepTimer, type StepTimerSource } from "./rules"

export interface CookTimer {
	/** "{dishKey}/{step}:{timer}" */
	id: string
	stepIndex: number
	label: string
	seconds: number
	endsAt: number
}

export interface CookState {
	phase: "cooking" | "handoff" | "done"
	step: number
	stepCount: number
	/** Which dish of the dinner is on screen (0-based) and how many there are. */
	dish: number
	dishCount: number
	dishKey: string
	timers: CookTimer[]
}

export type CookEvent =
	| { type: "next" }
	| { type: "previous" }
	| { type: "goto"; step: number }
	| { type: "startTimer"; timer: StepTimer; now: number }
	| { type: "addMinute"; id: string; now: number }
	| { type: "stopTimer"; id: string }
	| { type: "clearTimer"; id: string; now: number }
	| { type: "finish"; hasNext?: boolean }
	| { type: "startNextDish"; stepCount: number; dishKey: string }

export interface CookStart {
	stepCount: number
	dishKey: string
	dish?: number
	dishCount?: number
}

export function initialCook(start: CookStart): CookState {
	return {
		phase: "cooking",
		step: 0,
		stepCount: Math.max(0, start.stepCount),
		dish: start.dish ?? 0,
		dishCount: Math.max(1, start.dishCount ?? 1),
		dishKey: start.dishKey,
		timers: [],
	}
}

const clampStep = (step: number, count: number) =>
	Math.min(Math.max(0, Math.floor(step)), Math.max(0, count - 1))

export function timerView(timer: CookTimer, now: number) {
	const remaining = Math.max(0, Math.ceil((timer.endsAt - now) / 1000))
	return { remaining, done: remaining === 0, clock: formatClock(remaining) }
}

export function cookReducer(state: CookState, event: CookEvent): CookState {
	switch (event.type) {
		case "next":
			return { ...state, step: clampStep(state.step + 1, state.stepCount) }
		case "previous":
			return { ...state, step: clampStep(state.step - 1, state.stepCount) }
		case "goto":
			return { ...state, step: clampStep(event.step, state.stepCount) }
		case "startTimer": {
			const id = `${state.dishKey}/${event.timer.id}`
			if (event.timer.seconds <= 0 || state.timers.some((t) => t.id === id)) return state
			const timer: CookTimer = {
				id,
				stepIndex: event.timer.stepIndex,
				label: event.timer.label,
				seconds: event.timer.seconds,
				endsAt: event.now + event.timer.seconds * 1000,
			}
			return { ...state, timers: [...state.timers, timer] }
		}
		case "addMinute":
			return {
				...state,
				timers: state.timers.map((t) =>
					t.id === event.id ? { ...t, endsAt: Math.max(t.endsAt, event.now) + 60_000 } : t,
				),
			}
		case "stopTimer":
			return { ...state, timers: state.timers.filter((t) => t.id !== event.id) }
		case "clearTimer":
			return {
				...state,
				timers: state.timers.filter((t) => t.id !== event.id || !timerView(t, event.now).done),
			}
		case "finish": {
			// The dinner's queue knows best (it wraps to a dish skipped past); else by position.
			const more = event.hasNext ?? state.dish < state.dishCount - 1
			return { ...state, phase: more ? "handoff" : "done" }
		}
		case "startNextDish":
			return {
				...state,
				phase: "cooking",
				dish: Math.min(state.dish + 1, state.dishCount - 1),
				dishKey: event.dishKey,
				step: 0,
				stepCount: Math.max(0, event.stepCount),
			}
	}
}

/** Timers whose end fell after `since` and on or before `now`: what to chime and announce. */
export function finishedBetween(timers: readonly CookTimer[], since: number, now: number) {
	return timers.filter((t) => t.endsAt > since && t.endsAt <= now)
}

/** A timer still counting; closing Cook then asks "Stop cooking?". */
export function hasLiveTimer(state: CookState, now: number): boolean {
	return state.timers.some((t) => !timerView(t, now).done)
}

/** A cook older than this, with nothing still counting, starts fresh. */
const STALE_MS = 12 * 3_600_000

interface Saved {
	v: 1
	savedAt: number
	dishKey: string
	step: number
	timers: CookTimer[]
}

export function saveCook(state: CookState, now: number): string {
	const saved: Saved = {
		v: 1,
		savedAt: now,
		dishKey: state.dishKey,
		step: state.step,
		timers: state.timers,
	}
	return JSON.stringify(saved)
}

const isTimer = (t: unknown): t is CookTimer => {
	const r = t as Record<string, unknown> | null
	return (
		!!r &&
		typeof r.id === "string" &&
		typeof r.label === "string" &&
		typeof r.stepIndex === "number" &&
		typeof r.seconds === "number" &&
		typeof r.endsAt === "number"
	)
}

function parseSaved(raw: string | null | undefined): Saved | undefined {
	if (!raw) return undefined
	try {
		const value = JSON.parse(raw) as Partial<Saved>
		if (value.v !== 1 || typeof value.savedAt !== "number" || typeof value.step !== "number")
			return undefined
		if (typeof value.dishKey !== "string" || !Array.isArray(value.timers)) return undefined
		return { ...(value as Saved), timers: value.timers.filter(isTimer) }
	} catch {
		return undefined
	}
}

/**
 * The cook this page left (a reload, or Cook closed and opened again): the same step for the same
 * dish, and every timer. Junk, or a cook stale for 12 hours with nothing counting, starts fresh.
 */
export function restoreCook(
	raw: string | null | undefined,
	start: CookStart & { now: number },
): CookState {
	const fresh = initialCook(start)
	const saved = parseSaved(raw)
	if (!saved) return fresh
	const live = saved.timers.some((t) => t.endsAt > start.now)
	if (start.now - saved.savedAt > STALE_MS && !live) return fresh
	const step = saved.dishKey === start.dishKey ? clampStep(saved.step, fresh.stepCount) : 0
	return { ...fresh, step, timers: saved.timers }
}

/** The step a running timer belongs to, from 1; none here when it is another dish's. */
export const timerStep = (timer: CookTimer, dishKey: string) =>
	timer.id.startsWith(`${dishKey}/`) ? timer.stepIndex + 1 : undefined

/**
 * What a chip calls its timer: "Step 3", or its own name when it is another dish's (native
 * chipLabel) or its step has several ("First side"; the web's own, native says "Step 3" for each).
 */
export function timerChipName(
	timer: CookTimer,
	here: { dishKey: string; steps: readonly StepTimerSource[] },
): string {
	const step = timerStep(timer, here.dishKey)
	const several = (here.steps[timer.stepIndex]?.timers?.length ?? 0) > 1
	return step === undefined || several ? timer.label : `Step ${step}`
}
