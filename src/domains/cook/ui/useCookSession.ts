// One cook sitting in React: the Cook machine (restored from this browser, so a reload resumes the
// same step with every timer), saved on each change, and the timers' endings scheduled on the
// backend clock. An ending chimes; while the page is hidden it also notifies; the live region says
// "Timer done" (or "Timers done") once; a chip that ends in view pulses once.
import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState } from "react"
import { useBackend } from "@/backend"
import { cooksInHand } from "@/lib/cook-in-hand"
import {
	type CookEvent,
	type CookState,
	type CookTimer,
	cookReducer,
	counting,
	restoreCook,
	saveCook,
	timerView,
} from "../machine"
import type { MealAddress } from "../rules"
import { chime, notifyTimer } from "./alarms"
import { cookKey, local, type Store } from "./sitting"

export interface SessionStart {
	recipeId: string
	meal: MealAddress | undefined
	/** The steps' words, as the recipe has them now. */
	steps: readonly string[]
	/** The dish on screen: its timers are named for it. */
	dishKey: string
	/** A 0-based step from the URL; wins over the remembered one. */
	step?: number
	store?: Store
}

export function useCookSession(start: SessionStart) {
	const { clock } = useBackend()
	const store = start.store ?? local
	const key = cookKey(start.recipeId, start.meal)
	const [state, dispatch] = useReducer(cookReducer, undefined, () => {
		const stepCount = start.steps.length
		const restored = restoreCook(store.get(key), { ...start, stepCount, now: clock.now() })
		return start.step === undefined
			? restored
			: cookReducer(restored, { type: "goto", step: start.step })
	})
	const ended = useRef(false)
	/** Where the cook is, also for an answer that comes after Cook was left. */
	const at = useRef(state)
	const keep = useCallback(() => {
		if (!ended.current) store.set(key, saveCook(at.current, clock.now()))
	}, [store, key, clock])
	// Kept once more as it is put down: how long it waits counts from there. A layout effect, so it is
	// there before the pill looks for it.
	useLayoutEffect(() => {
		keep()
		return keep
	}, [keep])

	const alarms = useTimerAlarms(state.timers)

	/** The cook is over (closed, or the last dish finished): forget it in this browser. */
	const end = useCallback(() => {
		ended.current = true
		store.remove(key)
		cooksInHand.drop(key)
	}, [store, key])

	const send = useCallback(
		(event: CookEvent) => {
			at.current = cookReducer(at.current, event)
			keep()
			dispatch(event)
		},
		[keep],
	)
	// Corrected while it is being cooked: the cook stays at its step. Before the screen is drawn, so a step
	// that is gone is never shown.
	const steps = useRef(start.steps)
	useLayoutEffect(() => {
		const from = steps.current
		const to = start.steps
		steps.current = to
		if (from.length !== to.length || from.some((text, i) => text !== to[i]))
			send({ type: "recipeChanged", from, to })
	}, [start.steps, send])
	return { state, send, end, key, ended, ...alarms }
}

/** Rings each timer as it ends, on this page or another. */
export function useTimerAlarms(timers: CookTimer[]) {
	const { clock } = useBackend()
	const [announcement, setAnnouncement] = useState("")
	const [pulse, setPulse] = useState<{ ids: string[]; at: number }>({ ids: [], at: 0 })
	const latest = useRef(timers)
	latest.current = timers
	const clearAnnouncement = useRef<() => void>(() => {})

	const ring = useCallback(
		(timer: CookTimer) => {
			const hidden = document.visibilityState === "hidden"
			chime()
			if (hidden) notifyTimer(timer.label, timer.id)
			else setPulse({ ids: [timer.id], at: clock.now() })
			const done = latest.current.filter((t) => timerView(t, clock.now()).done).length
			setAnnouncement(done > 1 ? "Timers done" : "Timer done")
			clearAnnouncement.current()
			clearAnnouncement.current = clock.after(3000, () => setAnnouncement(""))
		},
		[clock],
	)

	useEffect(() => {
		const now = clock.now()
		const cancels = timers
			.filter((t) => counting(t, now))
			.map((t) => clock.after(t.endsAt - now, () => ring(t)))
		return () => {
			for (const cancel of cancels) cancel()
		}
	}, [timers, clock, ring])

	useEffect(() => () => clearAnnouncement.current(), [])
	return { announcement, pulse }
}

export type CookSession = ReturnType<typeof useCookSession>
export type { CookState }
