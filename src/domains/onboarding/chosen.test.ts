// Which dishes are ticked: the agent's own at first, and one somebody can't eat only by a tap.
import { expect, test } from "vitest"
import { chosenOf, ticked, turnedDown } from "./chosen"

const by = { key: "claude", name: "Claude" }
const fish = [{ person: "Mia", allergy: "fish" }]
const dishes = (clashes: typeof fish = []) => [
	{ key: "tacos", plannedBy: by, clashes },
	{ key: "stew", plannedBy: by, clashes: [] },
	{ key: "pizza", clashes: [] },
]
const UNTOUCHED = { chosen: null, anyway: [] }

test("the agent's dinners are ticked until one is touched, but for what somebody can't eat", () => {
	expect(chosenOf(UNTOUCHED, dishes())).toEqual(["tacos", "stew"])
	expect(chosenOf(UNTOUCHED, dishes(fish))).toEqual(["stew"])
	expect(turnedDown(UNTOUCHED, dishes(fish))).toEqual(["tacos"])
})

test("a tick goes when somebody can't eat it after all, also when another dish was tapped before", () => {
	const ticks = ticked(dishes(), ["tacos", "stew", "pizza"])
	expect(chosenOf(ticks, dishes(fish))).toEqual(["stew", "pizza"])
	// Tapped with that in sight, it is their choice, until it is tapped off.
	const again = ticked(dishes(fish), ["stew", "pizza", "tacos"])
	expect(chosenOf(again, dishes(fish))).toEqual(["stew", "pizza", "tacos"])
	expect(turnedDown(again, dishes(fish))).toEqual([])
	const off = ticked(dishes(fish), ["stew"])
	expect(off).toEqual({ chosen: ["stew"], anyway: [] })
	expect(turnedDown(off, dishes(fish))).toEqual(["tacos"])
})

test("tapped although Mia can't eat it, it goes again when Leo can't either", () => {
	const both = [...fish, { person: "Leo", allergy: "gluten" }]
	const ticks = ticked(dishes(fish), ["tacos", "stew"])
	expect(chosenOf(ticks, dishes(fish))).toEqual(["tacos", "stew"])
	expect(chosenOf(ticks, dishes(both))).toEqual(["stew"])
	expect(chosenOf(ticked(dishes(both), ["stew", "tacos"]), dishes(both))).toEqual(["stew", "tacos"])
})

test("a dish that is no longer on the page is not ticked", () => {
	expect(chosenOf({ chosen: ["gone", "pizza"], anyway: [] }, dishes())).toEqual(["pizza"])
})
