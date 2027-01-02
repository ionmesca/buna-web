// Which step comes first when the one asked for can't be answered yet.
import { describe, expect, test } from "vitest"
import type { Kitchen } from "../data"
import type { OnboardingStep } from "../status"
import type { OnboardingDraft } from "./draft"
import { insteadOf } from "./OnboardingScreen"

type Said = Pick<OnboardingDraft, "agent">
const nothing: Said = { agent: null }
const claude: Said = { agent: "claude" }
const own: Said = { agent: "buna" }

describe("insteadOf", () => {
	test.each<[string, OnboardingStep, Said, Kitchen["state"], OnboardingStep | null]>([
		["who is always open", "who", nothing, "empty", null],
		["the agent did it from its own chat", "who", nothing, "ready", "choose"],
		["it did, but hasn't asked about allergies", "who", nothing, "started", "food"],
		["back to who after picking", "who", claude, "ready", null],
		["a link to the message, nobody picked", "connect", nothing, "empty", "who"],
		["the message, for the one picked", "connect", claude, "empty", null],
		["Buna's own needs no message", "connect", own, "empty", "table"],
		["Buna's first question, nobody picked", "table", nothing, "empty", "who"],
		["an agent is in and has said nothing: Buna asks who eats", "table", claude, "empty", null],
		["Buna's first question", "table", own, "empty", null],
		["asked again, with what is known in the field", "table", own, "ready", null],
		["who eats comes before what they can't", "food", own, "empty", "table"],
		["nobody named by anyone", "food", claude, "empty", "table"],
		["nor anybody picked", "food", nothing, "empty", "who"],
		["Buna's second question", "food", own, "started", null],
		["the same question about the people an agent named", "food", claude, "started", null],
		["the dishes stand on their own", "choose", nothing, "empty", null],
		["somebody was added since, and not asked about", "choose", own, "started", "food"],
		["and so does the kitchen", "kitchen", nothing, "ready", null],
	])("%s", (_name, step, draft, state, expected) => {
		expect(insteadOf(step, draft, state)).toBe(expected)
	})
})
