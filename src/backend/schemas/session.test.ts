import { expect, test } from "vitest"
import {
	codedResultSchema,
	currentUserSchema,
	householdSummariesSchema,
	inviteDetailsSchema,
	onboardingStateSchema,
} from "./session"

test("invite details parse loosely; a missing invite is null", () => {
	const parsed = inviteDetailsSchema.parse({
		token: "tok",
		householdId: "h1",
		householdName: "Ana's Kitchen",
		inviterName: "Ana",
		inviteeEmail: null,
		role: "member",
		status: "pending",
		expiresAt: 100,
		acceptedAt: null,
	})
	expect(parsed).toMatchObject({ householdName: "Ana's Kitchen", status: "pending" })
	expect(inviteDetailsSchema.parse(null)).toBeNull()
	expect(() => inviteDetailsSchema.parse({ token: "tok", status: "lost" })).toThrow()
})

test("household summaries keep the id, name and role", () => {
	expect(
		householdSummariesSchema.parse([
			{ userId: "u1", householdId: "h1", name: "Ana's Kitchen", role: "owner", joinedAt: 1 },
		]),
	).toEqual([
		{
			userId: "u1",
			householdId: "h1",
			name: "Ana's Kitchen",
			role: "owner",
			isDefault: false,
			joinedAt: 1,
		},
	])
	expect(householdSummariesSchema.parse([])).toEqual([])
})

test("the current user is an id with a name and email, or null", () => {
	expect(
		currentUserSchema.parse({ _id: "users_1", name: "Ana", email: "ana@example.com", image: null }),
	).toEqual({ id: "users_1", name: "Ana", email: "ana@example.com" })
	expect(currentUserSchema.parse(null)).toBeNull()
})

test("onboarding state says whether the household answered anything yet", () => {
	expect(onboardingStateSchema.parse({ isFirstSession: true, quickSet: null })).toEqual({
		isFirstSession: true,
		answered: false,
	})
	expect(
		onboardingStateSchema.parse({ isFirstSession: false, quickSet: { skipped: true } }),
	).toEqual({ isFirstSession: false, answered: true })
})

test("claim and invite answers are ok, or a code with a message", () => {
	expect(codedResultSchema.parse({ ok: true, claimed: true })).toEqual({ ok: true, claimed: true })
	expect(codedResultSchema.parse({ ok: false, code: "claim_taken", message: "x" })).toEqual({
		ok: false,
		code: "claim_taken",
		message: "x",
	})
	expect(() => codedResultSchema.parse({ ok: false })).toThrow()
})
