// Whose call this is (docs/decisions/2026-10-04-s9-voice-scope.md): one person in one household. Once the page knows,
// any change (a sign-out, another person, a household switch) ends the call.
import { describe, expect, test } from "vitest"
import { householdSeen, NO_HOUSEHOLD, nextScope, type VoiceScope } from "./scope"

const ana = { user: "users_ana", household: "households_kitchen" }
const anaLoading = { user: "users_ana", household: null }

/** Feeds what the page sees, in order, and returns where each step ended the call. */
function walk(...seen: VoiceScope[]) {
	let scope: VoiceScope | undefined
	return seen.map((next) => {
		const step = nextScope(scope, next)
		scope = step.scope
		return step.ends
	})
}

describe("a call's scope", () => {
	test("learning whose page this is ends nothing", () => {
		expect(walk(ana)).toEqual([false])
		expect(walk(anaLoading, ana)).toEqual([false, false])
		expect(walk(null)).toEqual([false])
	})

	test("the same person in the same household keeps the call", () => {
		expect(walk(ana, { ...ana })).toEqual([false, false])
	})

	test("another household, another person or no one ends it", () => {
		expect(walk(ana, { ...ana, household: "households_allotment" })).toEqual([false, true])
		expect(walk(ana, { ...ana, user: "users_chris" })).toEqual([false, true])
		expect(walk(ana, null)).toEqual([false, true])
	})

	test("while the household loads, a person change still ends it", () => {
		expect(walk(anaLoading, { user: "users_chris", household: null })).toEqual([false, true])
		expect(walk(anaLoading, null)).toEqual([false, true])
	})

	test("a household confirmed gone ends it, as a switch does", () => {
		expect(walk(ana, { ...ana, household: NO_HOUSEHOLD })).toEqual([false, true])
		expect(walk(ana, anaLoading, { ...ana, household: NO_HOUSEHOLD })).toEqual([false, false, true])
	})

	test("a household briefly unknown keeps the one that was, so the switch after it still ends", () => {
		expect(walk(ana, anaLoading, ana)).toEqual([false, false, false])
		expect(walk(ana, anaLoading, { ...ana, household: "households_allotment" })).toEqual([
			false,
			false,
			true,
		])
	})
})

describe("reading the household (the session gate's membershipFrom answer)", () => {
	const ready = <T>(data: T) => ({ status: "ready" as const, data, reconnecting: false })
	const kitchen = { id: "households_kitchen" }

	test("an answered household is that household", () => {
		expect(householdSeen(ready(kitchen), "present")).toBe("households_kitchen")
	})

	test("a none the gate confirms is no household", () => {
		expect(householdSeen(ready(null), "none")).toBe(NO_HOUSEHOLD)
	})

	test("anything the gate does not yet know, or still loading, is unknown", () => {
		expect(householdSeen(ready(null), "unknown")).toBeNull()
		expect(householdSeen({ status: "loading" }, "unknown")).toBeNull()
		expect(householdSeen({ status: "loading" }, "present")).toBeNull()
	})
})
