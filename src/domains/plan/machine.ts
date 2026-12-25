// The Plan's rolling forward window (pure; native PlanForwardHorizon in PlanDTO.swift). Two asks
// widen it: a person's reach to the end, which always widens short of the cap, and a speculative
// prefetch, which stops once a wider window finds nothing new. One window is in flight at a time;
// a reach that arrives meanwhile is remembered and issued when the window lands. A failed
// extension rolls back to the last good width and keeps the rows already shown.
//
// Unlike native, a reach right after a week that brought nothing new looks all the way out (to the
// cap) in one ask: a short Plan keeps its end in view, so each answer arms the next reach, and a
// week at a time walked a quiet household out to six months in 25 asks on every open.

export const HORIZON = { initial: 7, step: 7, max: 26 * 7 } as const

export interface Horizon {
	/** Days ahead of today the upcoming query asks for. */
	days: number
	/** A wider window was asked for and has not answered yet. */
	extending: boolean
	/** A wider window came back with nothing new; gates the automatic prefetch only. */
	prefetchExhausted: boolean
	/** A person's reach arrived while a window was in flight. */
	queuedReach: boolean
	/** Upcoming rows before the current extension, to tell "found more" from "nothing there". */
	countBefore: number
	/** The width before the current extension, where a failed one rolls back to. */
	daysBefore: number
	/** The last wider window found nothing new: the next reach goes straight to the cap. */
	foundNothing: boolean
}

/** `open: true` means re-open the upcoming query at `state.days`. */
export interface Step {
	state: Horizon
	open: boolean
}

export const initialHorizon = (): Horizon => ({
	days: HORIZON.initial,
	extending: false,
	prefetchExhausted: false,
	queuedReach: false,
	countBefore: 0,
	daysBefore: HORIZON.initial,
	foundNothing: false,
})

export const canExtend = (h: Horizon) => h.days < HORIZON.max

function widen(h: Horizon, count: number): Step {
	return {
		state: {
			...h,
			extending: true,
			queuedReach: false,
			countBefore: count,
			daysBefore: h.days,
			days: h.foundNothing ? HORIZON.max : Math.min(h.days + HORIZON.step, HORIZON.max),
		},
		open: true,
	}
}

export function requestUserReach(h: Horizon, count: number): Step {
	if (!canExtend(h)) return { state: h, open: false }
	if (h.extending) return { state: { ...h, queuedReach: true }, open: false }
	return widen(h, count)
}

export function requestPrefetch(h: Horizon, count: number): Step {
	if (!canExtend(h) || h.prefetchExhausted || h.extending) return { state: h, open: false }
	return widen(h, count)
}

/** A window answered with `count` upcoming rows. Opens again when a reach was waiting. */
export function noteArrival(h: Horizon, count: number): Step {
	if (!h.extending) return { state: h, open: false }
	const nothingNew = count <= h.countBefore
	const landed: Horizon = {
		...h,
		extending: false,
		prefetchExhausted: h.prefetchExhausted || nothingNew,
		foundNothing: nothingNew,
	}
	if (!h.queuedReach) return { state: landed, open: false }
	return widen(landed, count)
}

/** A wider window failed. `rolledBack: false` means it was not an extension: the screen failed. */
export function rollBackFailedExtension(h: Horizon): { state: Horizon; rolledBack: boolean } {
	if (!h.extending) return { state: h, rolledBack: false }
	return {
		state: { ...h, extending: false, queuedReach: false, days: h.daysBefore },
		rolledBack: true,
	}
}
