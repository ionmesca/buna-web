// Whose call this is (Lead ruling 2026-10-04): one person in one household. Once the page knows,
// any change (a sign-out, another person, a household switch) ends the call.
import { describe, expect, test } from "vitest"
import { scopeChanged } from "./scope"

const ana = { user: "users_ana", household: "households_kitchen" }

describe("a call's scope", () => {
	test("learning whose page this is ends nothing", () => {
		expect(scopeChanged(undefined, ana)).toBe(false)
		expect(scopeChanged(undefined, null)).toBe(false)
	})

	test("the same person in the same household keeps the call", () => {
		expect(scopeChanged(ana, { ...ana })).toBe(false)
	})

	test("another household, another person or no one ends it", () => {
		expect(scopeChanged(ana, { ...ana, household: "households_allotment" })).toBe(true)
		expect(scopeChanged(ana, { ...ana, user: "users_chris" })).toBe(true)
		expect(scopeChanged(ana, null)).toBe(true)
	})
})
