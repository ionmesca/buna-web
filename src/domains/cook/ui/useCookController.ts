// Cook's behaviour in one place, for CookView to render: the sitting, the moves (a key never
// animates movement, a pointer may), timers started on a tap (which also warms the chime and asks
// once to notify), the finish (a planned dish's cook is written at once, native finishPressed),
// putting it down for a moment (its step and its timers wait, useInHandAfter) and the keys.
import { type RefObject, useCallback, useEffect, useMemo, useRef, useState } from "react"
import { type Runner, useRunner } from "@/actions"
import { useBackend } from "@/backend"
import type { CookRecipe } from "@/backend/schemas/cook"
import { useReducedMotion } from "@/design-system/motion"
import { useUnits } from "@/domains/measure"
import type { CookEvent, CookState } from "../machine"
import { finishLabel, type MealAddress, type StepTimer, stepTimers } from "../rules"
import { askToNotify, holdScreenOn, warmChime } from "./alarms"
import type { SheetTab } from "./CookSheets"
import { DESKTOP, useMatches } from "./media"
import { beginSitting, noteCooked } from "./sitting"
import type { TimerDockProps } from "./TimerDock"
import type { CookViewProps } from "./types"
import { type CookAsk, useCookAsk } from "./useCookAsk"
import { useCookKeys } from "./useCookKeys"
import { type CookSession, useCookSession } from "./useCookSession"
import { useInHandAfter } from "./useInHandAfter"
import type { MoveOrigin } from "./useWheel"

export function useCookController(props: CookViewProps) {
	const { recipe, meal } = props
	const dishKey = meal?.dishId ?? recipe._id
	const steps = useMemo(() => recipe.steps.map((step) => step.text), [recipe.steps])
	const session = useCookSession({
		recipeId: recipe._id,
		meal,
		steps,
		dishKey,
		step: props.initialStep,
	})
	const { state, send } = session
	useInHandAfter(props, session)
	const { clock } = useBackend()
	const desktop = useMatches(DESKTOP)
	const reduced = useReducedMotion()
	const [lens] = useUnits()
	const [sheet, setSheet] = useState<SheetTab | null>(null)
	const ask = useCookAsk(state.step)
	const rootRef = useCookSurface(state.step, props.onStepChange)
	// Between dishes the step is behind you: only what already runs stays in reach.
	const offered = state.phase === "handoff" ? [] : offeredTimers(recipe, state)
	const startable = offered.filter((t) => !state.timers.some((r) => r.id === `${dishKey}/${t.id}`))
	const moves = useCookMoves(props, { session, startable, setSheet, ask, rootRef })
	const focusLost = useFocusKept(rootRef)
	return {
		rootRef,
		keys: moves.keys,
		session,
		layout: {
			...props,
			state,
			lens,
			desktop,
			reduced,
			origin: moves.origin,
			byKey: moves.byKey,
			sheet,
			onSheet: setSheet,
			ask,
			onClose: () => props.onClose("pointer"),
			onStep: (step: number) => send({ type: "goto", step }),
			onSelect: moves.select,
			onNext: () => moves.go("pointer", { type: "next" }),
			onBack: () => moves.go("pointer", { type: "previous" }),
			onFinish: () => void moves.finish(),
			finishing: moves.finishing,
			finishLabel: labelFor(props),
			dock: dockFor(
				{
					state,
					dishKey,
					steps: recipe.steps,
					startable,
					nameStartable: offered.length > 1,
					desktop,
					byKey: moves.byKey,
					pulse: session.pulse,
				},
				{
					send,
					now: clock.now,
					start: (timer) => moves.startTimer(timer, "pointer"),
					focusLost,
				},
			),
		},
	}
}

/** Moving between steps, and by what: a key is answered at once, anything else glides. */
function useSteps(send: CookSession["send"]) {
	const origin = useRef<MoveOrigin>("pointer")
	const [byKey, setByKey] = useState(false)
	const go = useCallback(
		(how: MoveOrigin, event: CookEvent) => {
			origin.current = how
			setByKey(how === "key")
			send(event)
		},
		[send],
	)
	/** A step tapped, on the wheel or in the list. Stable, so the cards are not drawn again for it. */
	const select = useCallback((step: number) => go("pointer", { type: "goto", step }), [go])
	return { go, select, origin, byKey, setByKey }
}

/** What finish_cooking says when the meal, or this dish of it, is not there any more. */
const OFF_THE_PLAN = new Set(["not_found", "dish_changed"])

/** What the person can do: move, start a timer, finish; by pointer or by key. */
function useCookMoves(
	props: CookViewProps,
	ctx: {
		session: CookSession
		startable: StepTimer[]
		setSheet: (tab: SheetTab) => void
		ask: CookAsk
		rootRef: RefObject<HTMLDivElement | null>
	},
) {
	const { recipe, meal, queue } = props
	const { session, startable, ask } = ctx
	const { state, send } = session
	const { clock } = useBackend()
	const runner = useRunner()
	const { go, select, origin, byKey, setByKey } = useSteps(send)
	const [finishing, setFinishing] = useState(false)
	const startTimer = (timer: StepTimer, how: MoveOrigin) => {
		warmChime()
		askToNotify()
		setByKey(how === "key")
		send({ type: "startTimer", timer, now: clock.now() })
	}
	// A planned dish is cooked before Cook moves on: if the write fails, the runner's toast says
	// why and the dish stays on its last step, where finishing again retries under the same id. One that
	// the plan no longer has is cooked all the same: Done records it for the recipe.
	const finish = async () => {
		if (finishing) return
		let planned = meal !== undefined
		if (meal) {
			setFinishing(true)
			const result = await writeCook(runner, recipe, meal)
			setFinishing(false)
			if (!result.ok && !OFF_THE_PLAN.has(result.code)) return
			planned = result.ok
		}
		if (!planned) beginSitting(recipe._id, undefined)
		// A question left open would stand behind the next dish and take its first Esc.
		ask.close()
		send({ type: "finish", hasNext: !!queue?.next })
		if (queue?.next) return
		session.end()
		props.onDone(planned)
	}
	const cooking = state.phase === "cooking"
	const last = state.step >= recipe.steps.length - 1
	const keys = useCookKeys(ctx.rootRef, cooking, {
		next: () => !last && go("key", { type: "next" }),
		previous: () => go("key", { type: "previous" }),
		timer: () => startable[0] && startTimer(startable[0], "key"),
		ingredients: () => ctx.setSheet("ingredients"),
		ask: () => ask.can && ask.open(state.step),
		escape: () => (ask.at ? ask.close() : props.onClose("keyboard")),
	})
	return {
		go,
		select,
		startTimer,
		finish,
		finishing,
		keys,
		origin,
		byKey,
	}
}

/**
 * The Cook surface: keeps the screen on, takes focus for the keys, reports the step for the URL.
 * The report follows the step alone: a route that passes a new callback each render (and
 * re-renders when the URL it writes changes) must not hear the same step twice.
 */
function useCookSurface(step: number, onStepChange: ((step: number) => void) | undefined) {
	const rootRef = useRef<HTMLDivElement>(null)
	const report = useRef(onStepChange)
	report.current = onStepChange
	useEffect(() => holdScreenOn(), [])
	useEffect(() => rootRef.current?.focus({ preventScroll: true }), [])
	useEffect(() => {
		report.current?.(step)
	}, [step])
	return rootRef
}

/**
 * The pressed button may go with the press (a step tapped, a timer started, stopped or cleared, a
 * call ended). The focus then goes back to the steps, where the keys page and time them; between
 * dishes, to Cook itself. A timer's menu asks for the same once it has closed.
 */
function useFocusKept(rootRef: RefObject<HTMLDivElement | null>) {
	const focusLost = useCallback(() => {
		if (!nowhere()) return
		const steps = rootRef.current?.querySelector<HTMLElement>("section[data-steps]")
		const place = steps && !steps.closest("[inert]") ? steps : rootRef.current
		place?.focus({ preventScroll: true })
	}, [rootRef])
	useEffect(focusLost)
	return focusLost
}

/** Focus is on nothing, or on something that is leaving. */
const nowhere = () => {
	const at = document.activeElement
	return !at || at === document.body || at.closest("[inert]") !== null
}

/** "I cooked it", "Rice done" or "We ate it". */
const labelFor = ({ recipe, queue }: CookViewProps) =>
	finishLabel({ title: recipe.title, count: queue?.evening.length ?? 1, hasNext: !!queue?.next })

/** The current step's timers, started or not. */
const offeredTimers = (recipe: CookRecipe, state: CookState) =>
	stepTimers(recipe.steps[state.step] ?? { text: "" }, state.step, recipe.importReadiness)

/**
 * The finish press. A planned dish is cooked at once; Done repeats the write under the same id with
 * how it went.
 */
async function writeCook(runner: Runner, recipe: CookRecipe, meal: MealAddress) {
	const { operationId } = beginSitting(recipe._id, meal)
	const result = await runner.run(
		"finish_cooking",
		{ recipeId: recipe._id, slotId: meal.slotId, dishId: meal.dishId },
		{ source: "pointer", operationId },
	)
	if (result.ok) noteCooked(recipe._id, meal)
	return result
}

function dockFor(
	view: Pick<
		TimerDockProps,
		"dishKey" | "steps" | "startable" | "nameStartable" | "desktop" | "pulse"
	> & {
		state: CookState
		byKey: boolean
	},
	act: {
		send: (event: CookEvent) => void
		now: () => number
		start: (timer: StepTimer) => void
		focusLost: () => void
	},
): TimerDockProps {
	const { send, now } = act
	return {
		timers: view.state.timers,
		dishKey: view.dishKey,
		steps: view.steps,
		startable: view.startable,
		nameStartable: view.nameStartable,
		desktop: view.desktop,
		instant: view.byKey,
		pulse: view.pulse,
		onStart: act.start,
		onAddMinute: (id) => send({ type: "addMinute", id, now: now() }),
		onPause: (id) => send({ type: "pauseTimer", id, now: now() }),
		onResume: (id) => send({ type: "resumeTimer", id, now: now() }),
		onStop: (id) => send({ type: "stopTimer", id }),
		onClear: (id) => send({ type: "clearTimer", id, now: now() }),
		onFocusLost: act.focusLost,
	}
}
