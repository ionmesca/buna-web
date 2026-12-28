// Which step comes first when the one asked for can't be answered yet, and what a person's sheet saves.
import { describe, expect, test } from "vitest"
import type { OnboardingStep } from "../status"
import type { OnboardingDraft } from "./draft"
import { insteadOf } from "./OnboardingScreen"
import { changeOf } from "./PersonSheet"

type Said = Pick<OnboardingDraft, "agent" | "people">
const nothing: Said = { agent: null, people: null }
const claude: Said = { agent: "claude", people: null }
const own: Said = { agent: "buna", people: null }
const answered: Said = { agent: "buna", people: "Sam" }

describe("insteadOf", () => {
	test.each<[string, OnboardingStep, Said, boolean, OnboardingStep | null]>([
		["who is always open", "who", nothing, false, null],
		["the agent did it from its own chat", "who", nothing, true, "choose"],
		["back to who after picking", "who", claude, true, null],
		["a link to the message, nobody picked", "connect", nothing, false, "who"],
		["the message, for the one picked", "connect", claude, false, null],
		["Buna's own needs no message", "connect", own, false, "table"],
		["Buna's questions belong to Buna's own", "table", claude, false, "who"],
		["Buna's first question", "table", own, false, null],
		["asked again, what is known would be lost", "table", own, true, "choose"],
		["back to an answer just given", "table", answered, true, null],
		["who eats comes before what they can't", "food", own, false, "table"],
		["Buna's second question", "food", answered, false, null],
		["the dishes stand on their own", "choose", nothing, false, null],
		["and so does the kitchen", "kitchen", nothing, true, null],
	])("%s", (_name, step, draft, known, expected) => {
		expect(insteadOf(step, draft, known)).toBe(expected)
	})
})

describe("changeOf", () => {
	const mia = { name: "Mia", picture: "duck", cantEat: ["Nuts", "Milk"] }

	test("nothing changed, nothing saved; the order of foods is no change", () => {
		expect(changeOf(mia, mia)).toBeNull()
		expect(changeOf(mia, { ...mia, name: " Mia ", cantEat: ["Milk", "Nuts"] })).toBeNull()
	})

	test("only what changed is saved, in one go", () => {
		expect(changeOf(mia, { ...mia, name: "Mimi", cantEat: ["Nuts"] })).toEqual({
			name: "Mimi",
			cantEat: ["Nuts"],
		})
		expect(changeOf(mia, { ...mia, picture: "face-3" })).toEqual({ picture: "face-3" })
	})

	test("an emptied name keeps the old one", () => {
		expect(changeOf(mia, { ...mia, name: "  " })).toBeNull()
	})
})
