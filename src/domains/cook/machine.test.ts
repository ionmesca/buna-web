// The Cook machine on a fake clock: steps move and clamp, timers count from a wall-clock end (so a
// sleeping tab loses nothing), several run at once, Add 1 minute and Stop work, a dinner of several
// dishes hands off one dish at a time with its timers intact, and a reload resumes where it was.
import { describe, expect, test } from "vitest"
import {
	type CookState,
	cookReducer,
	finishedBetween,
	foremost,
	foremostCook,
	initialCook,
	overAt,
	parseSaved,
	restoreCook,
	saveCook,
	timerStep,
	timerView,
} from "./machine"

const T0 = Date.UTC(2026, 9, 25, 17, 0, 0) // the DST weekend in Bucharest; wall clock is all that counts
const rice = { id: "0:rice", stepIndex: 0, label: "Rice", seconds: 600 }
const sauce = { id: "2:sauce", stepIndex: 2, label: "Curry sauce", seconds: 300 }

function cooking(overrides: Partial<CookState> = {}): CookState {
	return { ...initialCook({ stepCount: 5, dishKey: "dish-a" }), ...overrides }
}

describe("steps", () => {
	test("next and previous move one step and stop at the ends", () => {
		let state = cooking()
		state = cookReducer(state, { type: "previous" })
		expect(state.step).toBe(0)
		for (let i = 0; i < 9; i++) state = cookReducer(state, { type: "next" })
		expect(state.step).toBe(4)
	})

	test("going to a step clamps into the recipe", () => {
		expect(cookReducer(cooking(), { type: "goto", step: 3 }).step).toBe(3)
		expect(cookReducer(cooking(), { type: "goto", step: 99 }).step).toBe(4)
		expect(cookReducer(cooking(), { type: "goto", step: -2 }).step).toBe(0)
	})

	test("a recipe with no steps stays at zero", () => {
		const state = initialCook({ stepCount: 0, dishKey: "x" })
		expect(cookReducer(state, { type: "next" }).step).toBe(0)
	})
})

describe("a recipe corrected while it is being cooked", () => {
	const from = ["Mix", "Rest", "Heat", "Fry", "Serve"]
	const now = (step: number, to: string[]) =>
		cookReducer(cooking({ step }), { type: "recipeChanged", from, to })

	test("the cook stays at its step, wherever it stands now", () => {
		const shorter = ["Mix", "Heat", "Fry", "Serve"]
		expect(now(3, shorter)).toMatchObject({ step: 2, stepCount: 4 })
		expect(now(0, shorter).step).toBe(0)
		expect(now(3, ["Mix", "Rest", "Heat well", "Fry", "Serve"]).step).toBe(3)
		expect(now(3, ["Mix", "Rest", "Heat", "Fry slowly", "Serve"]).step).toBe(3)
	})

	test("a step taken out gives way to the next one, and the last to the one before", () => {
		expect(now(1, ["Mix", "Heat", "Fry", "Serve"]).step).toBe(1)
		expect(now(0, ["Rest", "Heat", "Fry", "Serve"]).step).toBe(0)
		expect(now(4, ["Mix", "Rest", "Heat", "Fry"]).step).toBe(3)
	})

	test("a step that was added can be reached", () => {
		const state = now(4, [...from, "Eat"])
		expect(cookReducer(state, { type: "next" }).step).toBe(5)
	})

	test("a recipe written anew keeps the number", () => {
		expect(now(3, ["Stir", "Wait", "Cook", "Plate"]).step).toBe(3)
		expect(now(4, ["Stir", "Wait"]).step).toBe(1)
	})

	test("one step taken out and another added never give two timers one name", () => {
		let state = cooking({ step: 2 })
		for (const stepIndex of [1, 2])
			state = cookReducer(state, {
				type: "startTimer",
				timer: { ...rice, id: `${stepIndex}:a`, stepIndex },
				now: T0,
			})
		const to = ["Mix", "Heat", "Fry", "Serve", "Eat"]
		state = cookReducer(state, { type: "recipeChanged", from, to })
		expect(state.step).toBe(1)
		expect(state.timers.map((t) => timerStep(t, "dish-a"))).toEqual([undefined, 1])
	})

	test("timers go with their steps, and one whose step is gone runs on", () => {
		const other = { ...rice, id: "dish-b/0:rice", endsAt: T0 }
		let state = cooking({ step: 3, timers: [other] })
		const timers = [rice, { ...rice, id: "1:a", stepIndex: 1 }, { ...sauce, id: "2:a" }]
		for (const timer of timers) state = cookReducer(state, { type: "startTimer", timer, now: T0 })
		state = cookReducer(state, {
			type: "recipeChanged",
			from,
			to: ["Mix", "Heat", "Fry", "Serve"],
		})
		expect(state.timers.map((t) => [t.id, timerStep(t, "dish-a")])).toEqual([
			["dish-b/0:rice", undefined],
			["dish-a/0:rice", 0],
			[expect.stringMatching(/^gone:.*dish-a\/1:a$/), undefined],
			["dish-a/1:a", 1],
		])
	})
})

describe("timers", () => {
	test("a timer counts down from its end time, however long the page slept", () => {
		const state = cookReducer(cooking(), { type: "startTimer", timer: rice, now: T0 })
		const [timer] = state.timers
		if (!timer) throw new Error("no timer")
		expect(timerView(timer, T0)).toMatchObject({ remaining: 600, done: false, clock: "10:00" })
		expect(timerView(timer, T0 + 999)).toMatchObject({ remaining: 600 })
		expect(timerView(timer, T0 + 1000)).toMatchObject({ remaining: 599, clock: "9:59" })
		expect(timerView(timer, T0 + 3_600_000)).toMatchObject({ remaining: 0, done: true })
	})

	test("several run at once, a running one cannot start twice, and empty durations never start", () => {
		let state = cookReducer(cooking(), { type: "startTimer", timer: rice, now: T0 })
		state = cookReducer(state, { type: "startTimer", timer: sauce, now: T0 + 5000 })
		state = cookReducer(state, { type: "startTimer", timer: rice, now: T0 + 9000 })
		state = cookReducer(state, {
			type: "startTimer",
			timer: { ...sauce, id: "3:zero", seconds: 0 },
			now: T0,
		})
		expect(state.timers.map((t) => t.id)).toEqual(["dish-a/0:rice", "dish-a/2:sauce"])
	})

	test("Add 1 minute moves the end a minute later; Stop removes it", () => {
		let state = cookReducer(cooking(), { type: "startTimer", timer: rice, now: T0 })
		const id = state.timers[0]?.id ?? ""
		state = cookReducer(state, { type: "addMinute", id, now: T0 + 1000 })
		expect(timerView(state.timers[0] ?? never(), T0 + 1000).remaining).toBe(659)
		state = cookReducer(state, { type: "stopTimer", id })
		expect(state.timers).toEqual([])
	})

	test("Add 1 minute on a finished timer gives one more minute from now", () => {
		let state = cookReducer(cooking(), { type: "startTimer", timer: rice, now: T0 })
		const id = state.timers[0]?.id ?? ""
		const later = T0 + 700_000
		state = cookReducer(state, { type: "addMinute", id, now: later })
		expect(timerView(state.timers[0] ?? never(), later)).toMatchObject({
			remaining: 60,
			done: false,
		})
	})

	test("only a finished timer clears on tap", () => {
		let state = cookReducer(cooking(), { type: "startTimer", timer: rice, now: T0 })
		const id = state.timers[0]?.id ?? ""
		state = cookReducer(state, { type: "clearTimer", id, now: T0 + 1000 })
		expect(state.timers).toHaveLength(1)
		state = cookReducer(state, { type: "clearTimer", id, now: T0 + 600_000 })
		expect(state.timers).toEqual([])
	})

	test("the timers that finished between two looks are reported once", () => {
		let state = cookReducer(cooking(), { type: "startTimer", timer: rice, now: T0 })
		state = cookReducer(state, { type: "startTimer", timer: sauce, now: T0 })
		expect(finishedBetween(state.timers, T0, T0 + 299_000)).toEqual([])
		expect(finishedBetween(state.timers, T0 + 299_000, T0 + 300_000).map((t) => t.label)).toEqual([
			"Curry sauce",
		])
		expect(finishedBetween(state.timers, T0 + 300_000, T0 + 900_000).map((t) => t.label)).toEqual([
			"Rice",
		])
	})

	test("paused, a timer stands still, and rings nothing", () => {
		let state = cookReducer(cooking(), { type: "startTimer", timer: rice, now: T0 })
		const id = state.timers[0]?.id ?? ""
		state = cookReducer(state, { type: "pauseTimer", id, now: T0 + 60_000 })
		state = cookReducer(state, { type: "pauseTimer", id, now: T0 + 90_000 }) // a second tap moves nothing
		const later = T0 + 3_600_000
		expect(timerView(state.timers[0] ?? never(), later)).toMatchObject({
			remaining: 540,
			done: false,
			paused: true,
		})
		expect(finishedBetween(state.timers, T0, later)).toEqual([])
		expect(cookReducer(state, { type: "clearTimer", id, now: later }).timers).toHaveLength(1)
	})

	test("resumed, it runs on from where it stood, with any minutes added meanwhile", () => {
		let state = cookReducer(cooking(), { type: "startTimer", timer: rice, now: T0 })
		const id = state.timers[0]?.id ?? ""
		state = cookReducer(state, { type: "resumeTimer", id, now: T0 + 1000 }) // not paused: nothing
		state = cookReducer(state, { type: "pauseTimer", id, now: T0 + 60_000 })
		state = cookReducer(state, { type: "addMinute", id, now: T0 + 120_000 })
		expect(timerView(state.timers[0] ?? never(), T0 + 120_000).remaining).toBe(600)
		state = cookReducer(state, { type: "resumeTimer", id, now: T0 + 900_000 })
		const view = timerView(state.timers[0] ?? never(), T0 + 960_000)
		expect(view).toMatchObject({ remaining: 540, paused: false })
		expect(finishedBetween(state.timers, T0, T0 + 1_500_000)).toHaveLength(1)
	})

	test("a timer that has run out cannot be paused", () => {
		let state = cookReducer(cooking(), { type: "startTimer", timer: rice, now: T0 })
		const id = state.timers[0]?.id ?? ""
		state = cookReducer(state, { type: "pauseTimer", id, now: T0 + 600_000 })
		const view = timerView(state.timers[0] ?? never(), T0 + 600_000)
		expect(view).toMatchObject({ done: true, paused: false })
	})
})

describe("a dinner of several dishes", () => {
	test("finishing a dish hands off; the last dish goes to Done", () => {
		const state = initialCook({ stepCount: 3, dishKey: "rice", dishCount: 2 })
		const handoff = cookReducer(state, { type: "finish" })
		expect(handoff.phase).toBe("handoff")
		const second = cookReducer(handoff, { type: "startNextDish", stepCount: 6, dishKey: "curry" })
		expect(second).toMatchObject({
			phase: "cooking",
			dish: 1,
			step: 0,
			stepCount: 6,
			dishKey: "curry",
		})
		expect(cookReducer(second, { type: "finish" }).phase).toBe("done")
	})

	test("timers survive the handoff, still named after their dish", () => {
		let state = initialCook({ stepCount: 3, dishKey: "rice", dishCount: 2 })
		state = cookReducer(state, { type: "startTimer", timer: rice, now: T0 })
		state = cookReducer(state, { type: "finish" })
		state = cookReducer(state, { type: "startNextDish", stepCount: 6, dishKey: "curry" })
		expect(state.timers.map((t) => [t.id, t.label])).toEqual([["rice/0:rice", "Rice"]])
	})

	test("one dish goes straight to Done", () => {
		expect(cookReducer(cooking(), { type: "finish" }).phase).toBe("done")
	})

	test("the meal's queue decides, even when the dish still to cook comes earlier", () => {
		const last = initialCook({ stepCount: 3, dishKey: "curry", dish: 1, dishCount: 2 })
		expect(cookReducer(last, { type: "finish", hasNext: true }).phase).toBe("handoff")
		expect(cookReducer(cooking(), { type: "finish", hasNext: false }).phase).toBe("done")
	})
})

describe("resume", () => {
	test("a reload comes back on the same step with its timers", () => {
		let state = cookReducer(cooking(), { type: "goto", step: 3 })
		state = cookReducer(state, { type: "startTimer", timer: sauce, now: T0 })
		const restored = restoreCook(saveCook(state, T0), {
			stepCount: 5,
			dishKey: "dish-a",
			now: T0 + 60_000,
		})
		expect(restored.step).toBe(3)
		expect(timerView(restored.timers[0] ?? never(), T0 + 60_000).remaining).toBe(240)
	})

	test("a paused timer comes back paused, but does not keep a cook of yesterday alive", () => {
		let state = cookReducer(cooking(), { type: "startTimer", timer: sauce, now: T0 })
		const id = state.timers[0]?.id ?? ""
		state = cookReducer(state, { type: "pauseTimer", id, now: T0 + 60_000 })
		const saved = saveCook(state, T0 + 60_000)
		const start = { stepCount: 5, dishKey: "dish-a" }
		const [timer] = restoreCook(saved, { ...start, now: T0 + 3_600_000 }).timers
		const view = timerView(timer ?? never(), T0 + 3_600_000)
		expect(view).toMatchObject({ remaining: 240, paused: true })
		expect(restoreCook(saved, { ...start, now: T0 + 13 * 3_600_000 }).timers).toEqual([])
	})

	test("a saved cook for another dish keeps its timers but starts this dish at the top", () => {
		let state = cookReducer(cooking(), { type: "goto", step: 3 })
		state = cookReducer(state, { type: "startTimer", timer: sauce, now: T0 })
		const restored = restoreCook(saveCook(state, T0), { stepCount: 2, dishKey: "dish-b", now: T0 })
		expect(restored.step).toBe(0)
		expect(restored.timers).toHaveLength(1)
	})

	test("between two dishes it comes back to the pause, never to the dish that is cooked", () => {
		const start = { stepCount: 5, dishKey: "dish-a", now: T0 }
		const state = cookReducer(initialCook(start), { type: "finish", hasNext: true })
		expect(restoreCook(saveCook(state, T0), start).phase).toBe("handoff")
		const next = restoreCook(saveCook(state, T0), { ...start, dishKey: "dish-b" })
		expect(next).toMatchObject({ phase: "cooking", step: 0 })
	})

	test("junk, a recipe that shrank, and a stale cook all start fresh", () => {
		const fresh = { stepCount: 5, dishKey: "dish-a", now: T0 }
		expect(restoreCook("{nope", fresh)).toEqual(initialCook(fresh))
		expect(restoreCook(JSON.stringify({ v: 1, step: "x" }), fresh)).toEqual(initialCook(fresh))
		const saved = saveCook(cookReducer(cooking(), { type: "goto", step: 4 }), T0)
		expect(restoreCook(saved, { ...fresh, stepCount: 2 }).step).toBe(1)
		expect(restoreCook(saved, { ...fresh, now: T0 + 13 * 3_600_000 })).toEqual(initialCook(fresh))
	})
})

describe("a cook that was put down", () => {
	const HOUR = 3_600_000
	const saved = (state: CookState, now: number) => parseSaved(saveCook(state, now)) ?? never()

	test("is over four hours after it was left, or after its last timer ended", () => {
		expect(overAt(saved(cooking(), T0))).toBe(T0 + 4 * HOUR)
		const long = { ...sauce, seconds: 6 * 3600 }
		const state = cookReducer(cooking(), { type: "startTimer", timer: long, now: T0 })
		expect(overAt(saved(state, T0))).toBe(T0 + 10 * HOUR)
	})

	test("junk is nothing to come back to", () => {
		for (const raw of [null, "", "{nope", "{}", JSON.stringify({ v: 1, step: 2 })])
			expect(parseSaved(raw)).toBeUndefined()
	})

	test("shows a timer that is done before one that runs, the next to end first, a paused one last", () => {
		let state = cookReducer(cooking(), { type: "startTimer", timer: rice, now: T0 })
		state = cookReducer(state, { type: "startTimer", timer: sauce, now: T0 })
		const label = (now: number) => foremost(state.timers, now)?.label
		expect(label(T0)).toBe("Curry sauce")
		expect(label(T0 + 301_000)).toBe("Curry sauce")
		const id = state.timers.find((t) => t.label === "Curry sauce")?.id ?? ""
		state = cookReducer(state, { type: "pauseTimer", id, now: T0 + 60_000 })
		expect(label(T0 + 60_000)).toBe("Rice")
		expect(foremost([], T0)).toBeUndefined()
	})

	test("of several, the one whose timer is done or ends next comes first, else the last put down", () => {
		const run = (timer: typeof rice, now = T0) =>
			cookReducer(cooking(), { type: "startTimer", timer, now })
		const [cake, ragu, soup] = [run(rice), run(sauce), cooking()]
		expect(foremostCook([cake, ragu])).toBe(ragu)
		expect(foremostCook([soup, cake])).toBe(cake)
		expect(foremostCook([soup, cooking()])).toBe(soup)
		const paused = cookReducer(ragu, {
			type: "pauseTimer",
			id: ragu.timers[0]?.id ?? "",
			now: T0 + 1000,
		})
		expect(foremostCook([soup, paused])).toBe(soup)
		expect(foremostCook([])).toBeUndefined()
	})
})

function never(): never {
	throw new Error("missing")
}

describe("the step a running timer belongs to", () => {
	test("is its place in the list, and none here when it is another dish's", () => {
		const cod = { id: "d1/0:t", stepIndex: 0, label: "Poach the cod", seconds: 60, endsAt: T0 }
		expect(timerStep(cod, "d2")).toBeUndefined()
		expect(timerStep(cod, "d1")).toBe(0)
	})
})
