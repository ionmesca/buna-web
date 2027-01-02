// The Cook machine (pure; no React, no backend): where the cook is, its timers and the dinner's
// dish queue. Timers keep a wall-clock end and derive what is left from the clock, so a tab that
// slept or a phone that locked loses nothing (decision cook-timers-wall-clock). A paused one stands at the moment it was paused. Timer ids carry
// their dish, so a rice timer started before the curry keeps running, still named, after the
// handoff (decision one-dish-at-a-time-cook). Mirrors native CookView.swift + CookTimers.swift.
import { formatClock, type StepTimer } from "./rules"

export interface CookTimer {
	/** "{dishKey}/{step}:{timer}" */
	id: string
	stepIndex: number
	label: string
	seconds: number
	/** When it ends if it runs on; a pause moves it. */
	endsAt: number
	/** Standing still since. What is left is then counted from here, not from now. */
	pausedAt?: number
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
	| { type: "pauseTimer"; id: string; now: number }
	| { type: "resumeTimer"; id: string; now: number }
	| { type: "stopTimer"; id: string }
	| { type: "clearTimer"; id: string; now: number }
	| { type: "finish"; hasNext?: boolean }
	| { type: "startNextDish"; stepCount: number; dishKey: string }
	| { type: "recipeChanged"; from: readonly string[]; to: readonly string[] }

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

/**
 * Where a step stands once the recipe was corrected, here or by somebody else: found by its words, and
 * one that was only reworded keeps its number. None when it was taken out. No two steps share a place.
 */
function stepNow(step: number, from: readonly string[], to: readonly string[]): number | undefined {
	const words = from[step]
	const nth = from.slice(0, step).filter((text) => text === words).length
	const same = to.flatMap((text, i) => (text === words ? [i] : []))[nth]
	const reworded = from.length === to.length && !from.includes(to[step] ?? "")
	return same ?? (reworded ? step : undefined)
}

/** The cook goes on at the same step, its timers with their steps. */
function afterCorrection(
	state: CookState,
	from: readonly string[],
	to: readonly string[],
): CookState {
	// A step that was taken out gives way to the one after it; in a recipe written anew the number holds.
	let before = state.step
	while (before >= 0 && stepNow(before, from, to) === undefined) before -= 1
	const step = to.some((text) => from.includes(text))
		? (stepNow(before, from, to) ?? -1) + (before === state.step ? 0 : 1)
		: state.step
	return {
		...state,
		step: clampStep(step, to.length),
		stepCount: to.length,
		timers: state.timers.map((t) => {
			const own = `${state.dishKey}/${t.stepIndex}:`
			if (!t.id.startsWith(own)) return t
			const stepIndex = stepNow(t.stepIndex, from, to)
			// It runs on without its step.
			if (stepIndex === undefined) return { ...t, id: `gone:${t.endsAt}:${t.id}` }
			return { ...t, id: `${state.dishKey}/${stepIndex}:${t.id.slice(own.length)}`, stepIndex }
		}),
	}
}

export function timerView(timer: CookTimer, now: number) {
	const remaining = Math.max(0, Math.ceil((timer.endsAt - (timer.pausedAt ?? now)) / 1000))
	return {
		remaining,
		done: remaining === 0,
		paused: timer.pausedAt !== undefined,
		clock: formatClock(remaining),
	}
}

/** Time runs on it: neither paused nor over. */
export const counting = (timer: CookTimer, now: number) =>
	timer.pausedAt === undefined && timer.endsAt > now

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
					t.id === event.id
						? { ...t, endsAt: Math.max(t.endsAt, t.pausedAt ?? event.now) + 60_000 }
						: t,
				),
			}
		case "pauseTimer":
			return {
				...state,
				timers: state.timers.map((t) =>
					t.id === event.id && counting(t, event.now) ? { ...t, pausedAt: event.now } : t,
				),
			}
		case "resumeTimer":
			return {
				...state,
				timers: state.timers.map((t) => {
					if (t.id !== event.id || t.pausedAt === undefined) return t
					const { pausedAt, ...timer } = t
					return { ...timer, endsAt: t.endsAt + Math.max(0, event.now - pausedAt) }
				}),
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
		case "recipeChanged":
			return afterCorrection(state, event.from, event.to)
	}
}

/** Timers whose end fell after `since` and on or before `now`: what to chime and announce. */
export function finishedBetween(timers: readonly CookTimer[], since: number, now: number) {
	return timers.filter((t) => counting(t, since) && !counting(t, now))
}

/** A cook older than this, with nothing still counting, starts fresh. */
const STALE_MS = 12 * 3_600_000

export interface SavedCook {
	v: 1
	savedAt: number
	dishKey: string
	step: number
	timers: CookTimer[]
	/** `dishKey` is cooked and the next dish not begun. */
	between?: true
}

export function saveCook(state: CookState, now: number): string {
	const saved: SavedCook = {
		v: 1,
		savedAt: now,
		dishKey: state.dishKey,
		step: state.step,
		timers: state.timers,
		...(state.phase === "handoff" ? { between: true } : {}),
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
		typeof r.endsAt === "number" &&
		(r.pausedAt === undefined || typeof r.pausedAt === "number")
	)
}

/** What this browser remembers of a cook; nothing for junk. */
export function parseSaved(raw: string | null | undefined): SavedCook | undefined {
	if (!raw) return undefined
	try {
		const value = JSON.parse(raw) as Partial<SavedCook>
		if (value.v !== 1 || typeof value.savedAt !== "number" || typeof value.step !== "number")
			return undefined
		if (typeof value.dishKey !== "string" || !Array.isArray(value.timers)) return undefined
		return { ...(value as SavedCook), timers: value.timers.filter(isTimer) }
	} catch {
		return undefined
	}
}

/**
 * The cook this page left (a reload, or Cook closed and opened again): the same step for the same
 * dish, or the pause after it, and every timer. Junk, or a cook stale for 12 hours with nothing counting, starts fresh.
 */
export function restoreCook(
	raw: string | null | undefined,
	start: CookStart & { now: number },
): CookState {
	const fresh = initialCook(start)
	const saved = parseSaved(raw)
	if (!saved) return fresh
	const live = saved.timers.some((t) => counting(t, start.now))
	if (start.now - saved.savedAt > STALE_MS && !live) return fresh
	const { timers } = saved
	if (saved.dishKey !== start.dishKey) return { ...fresh, timers }
	const phase = saved.between ? "handoff" : "cooking"
	return { ...fresh, phase, step: clampStep(saved.step, fresh.stepCount), timers }
}

/** Put down this long with nothing counting, a cook is over: nothing leads back to it any more. */
const PUT_DOWN_MS = 4 * 3_600_000

/** When a cook that was put down is over. */
export function overAt(saved: SavedCook): number {
	const ends = saved.timers.map((t) => (t.pausedAt === undefined ? t.endsAt : 0))
	return Math.max(saved.savedAt, ...ends) + PUT_DOWN_MS
}

/** The timer that matters most of a cook put down: one that is done, the next to end, a paused one. */
export function foremost(timers: readonly CookTimer[], now: number): CookTimer | undefined {
	const rank = (t: CookTimer) => {
		const { done, paused } = timerView(t, now)
		return done ? 0 : paused ? 2 : 1
	}
	return [...timers].sort((a, b) => rank(a) - rank(b) || a.endsAt - b.endsAt)[0]
}

/** Of several cooks put down (the last one first), the one that needs the person: a timer of it is done,
 *  or is the next to end. With nothing counting, the last one put down. */
export function foremostCook<T extends { timers: readonly CookTimer[] }>(
	cooks: readonly T[],
): T | undefined {
	const due = cooks.flatMap((cook) =>
		cook.timers
			.filter((timer) => timer.pausedAt === undefined)
			.map(({ endsAt }) => ({ cook, endsAt })),
	)
	return due.sort((a, b) => a.endsAt - b.endsAt)[0]?.cook ?? cooks[0]
}

/** The step a running timer belongs to, from 0; none here when it is another dish's. */
export const timerStep = (timer: CookTimer, dishKey: string) =>
	timer.id.startsWith(`${dishKey}/`) ? timer.stepIndex : undefined
