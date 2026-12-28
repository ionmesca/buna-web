// Which step comes first when the one asked for can't be answered yet, and what a person's sheet saves.
import { describe, expect, test } from "vitest"
import type { Kitchen } from "../data"
import type { OnboardingStep } from "../status"
import type { OnboardingDraft } from "./draft"
import { insteadOf } from "./OnboardingScreen"
import { changeOf } from "./PersonSheet"

type Said = Pick<OnboardingDraft, "agent" | "seated">
const nothing: Said = { agent: null, seated: false }
const claude: Said = { agent: "claude", seated: false }
const own: Said = { agent: "buna", seated: false }
const answered: Said = { agent: "buna", seated: true }

describe("insteadOf", () => {
	test.each<[string, OnboardingStep, Said, Kitchen["state"], OnboardingStep | null]>([
		["who is always open", "who", nothing, "empty", null],
		["the agent did it from its own chat", "who", nothing, "ready", "choose"],
		["it did, but hasn't asked about allergies", "who", nothing, "started", "food"],
		["back to who after picking", "who", claude, "ready", null],
		["a link to the message, nobody picked", "connect", nothing, "empty", "who"],
		["the message, for the one picked", "connect", claude, "empty", null],
		["Buna's own needs no message", "connect", own, "empty", "table"],
		["Buna's first question belongs to Buna's own", "table", claude, "empty", "who"],
		["Buna's first question", "table", own, "empty", null],
		["asked again, with what is known in the field", "table", own, "ready", null],
		["who eats comes before what they can't", "food", own, "empty", "table"],
		["nobody named by anyone", "food", claude, "empty", "who"],
		["Buna's second question", "food", answered, "empty", null],
		["the same question about the people an agent named", "food", claude, "started", null],
		["the dishes stand on their own", "choose", nothing, "empty", null],
		["somebody was added since, and not asked about", "choose", answered, "started", "food"],
		["and so does the kitchen", "kitchen", nothing, "ready", null],
	])("%s", (_name, step, draft, state, expected) => {
		expect(insteadOf(step, draft, state)).toBe(expected)
	})
})

describe("changeOf", () => {
	const rules = ["Eggs only baked", "Nuts (severe)"]
	const mia = { name: "Mia", picture: "duck", cantEat: ["Nuts", "Milk"], rules }

	test("nothing changed, nothing saved; the order of foods is no change", () => {
		expect(changeOf(mia, mia)).toBeNull()
		expect(changeOf(mia, { ...mia, name: " Mia ", cantEat: ["Milk", "Nuts"] })).toBeNull()
	})

	test("only what changed is saved, in one go", () => {
		expect(changeOf(mia, { ...mia, name: "Mimi", cantEat: ["Nuts", "Kiwi"] })).toEqual({
			name: "Mimi",
			addFoods: ["Kiwi"],
			removeFoods: ["Milk"],
		})
		expect(changeOf(mia, { ...mia, picture: "face-3" })).toEqual({ picture: "face-3" })
	})

	test("a rule that is gone is named in its own words, and one that came meanwhile is not", () => {
		const now = { ...mia, rules: ["Eggs only baked"] }
		expect(changeOf(mia, now)).toEqual({ removeRules: ["Nuts (severe)"] })
		expect(changeOf({ ...mia, rules: ["Eggs only baked"] }, now)).toBeNull()
	})

	test("an emptied name keeps the old one", () => {
		expect(changeOf(mia, { ...mia, name: "  " })).toBeNull()
	})
})
