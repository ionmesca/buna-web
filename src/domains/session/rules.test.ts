// Session's pure rules: where a person may go (the gate), where sign-in returns them (`next`),
// what a sign-up form must hold before it is sent, and the copy for every claim and invite refusal.
import { describe, expect, test } from "vitest"
import { checkSignUp, claimRefusal, closedInvite, inviteRefusal, placeRefusal } from "./form-rules"
import { gateFor, heldMembership, membershipFrom, onboardingFrom, safeNext } from "./rules"

describe("safeNext keeps sign-in's return path on this app", () => {
	test("a same-origin path with its search and hash survives", () => {
		expect(safeNext("/recipes/r1?servings=4#steps")).toBe("/recipes/r1?servings=4#steps")
		expect(safeNext("/join?token=abc")).toBe("/join?token=abc")
	})

	test("anything that could leave the app falls back to the start", () => {
		for (const raw of [
			"https://evil.example/plan",
			"//evil.example/plan",
			"/\\evil.example",
			"\\\\evil.example",
			"javascript:alert(1)",
			"plan",
			"",
			"/plan\nX-Header: 1",
			undefined,
			42,
		])
			expect(safeNext(raw), String(raw)).toBe("/")
	})

	test("sign-in never returns to itself", () => {
		expect(safeNext("/sign-in?next=/plan")).toBe("/")
	})

	test.each(["/.//evil.test", "/a/..//evil.test", "/%2e//evil.test"])(
		"%s, which comes out as another origin, is not followed",
		(path) => expect(safeNext(path)).toBe("/"),
	)

	test("an absurdly long path is not followed", () => {
		expect(safeNext(`/plan?q=${"a".repeat(9000)}`)).toBe("/")
	})
})

describe("membership: zero households only once the person is known", () => {
	test("a household or more is present", () => {
		expect(membershipFrom({ households: [{ householdId: "h1" }], user: undefined })).toBe("present")
	})

	test("an empty list for a known person is none", () => {
		expect(membershipFrom({ households: [], user: { id: "u1" } })).toBe("none")
	})

	test("an empty list before the backend knows who is asking is unknown, not none", () => {
		expect(membershipFrom({ households: [], user: null })).toBe("unknown")
		expect(membershipFrom({ households: [], user: undefined })).toBe("unknown")
		expect(membershipFrom({ households: undefined, user: { id: "u1" } })).toBe("unknown")
	})

	test("a failed read keeps what was confirmed for the same account, and only on failure", () => {
		const none = { account: "u1", membership: "none" } as const
		expect(heldMembership("unknown", true, "u1", none)).toBe("none")
		expect(heldMembership("unknown", false, "u1", none)).toBe("unknown")
		expect(heldMembership("unknown", true, "u2", none)).toBe("unknown")
		expect(heldMembership("present", true, "u1", none)).toBe("present")
		expect(heldMembership("unknown", true, null, none)).toBe("unknown")
	})
})

describe("onboarding is needed only by a household that has done nothing yet", () => {
	test("a first session with no answers yet needs onboarding", () => {
		expect(onboardingFrom({ isFirstSession: true, answered: false })).toBe("needed")
	})

	test("answered or skipped, or with any meal or message, it is done", () => {
		expect(onboardingFrom({ isFirstSession: true, answered: true })).toBe("done")
		expect(onboardingFrom({ isFirstSession: false, answered: false })).toBe("done")
	})

	test("not read yet is unknown", () => {
		expect(onboardingFrom(undefined)).toBe("unknown")
	})
})

describe("the gate", () => {
	const signedIn = {
		session: "signedIn",
		households: "present",
		onboarding: "done",
	} as const

	test("public pages open for anyone, whatever the session", () => {
		for (const path of ["/sign-in", "/claim", "/join", "/setup", "/shopping/tok_123"])
			for (const session of ["loading", "presumed", "signedOut", "signedIn"] as const)
				expect(gateFor({ ...signedIn, session, path, href: path }), `${path} ${session}`).toEqual({
					kind: "enter",
				})
	})

	test("the Shopping room itself is not public", () => {
		expect(
			gateFor({ ...signedIn, session: "signedOut", path: "/shopping", href: "/shopping" }),
		).toEqual({ kind: "signIn", next: "/shopping" })
	})

	test("waits while the stored session is restored", () => {
		expect(gateFor({ ...signedIn, session: "loading", path: "/plan", href: "/plan" })).toEqual({
			kind: "wait",
		})
	})

	test("enters at once where this device kept the account's screens", () => {
		const restoring = { session: "presumed", households: "unknown", onboarding: "unknown" } as const
		expect(gateFor({ ...restoring, path: "/plan", href: "/plan" })).toEqual({ kind: "enter" })
		const step = "/onboarding/who"
		expect(gateFor({ ...restoring, path: step, href: step })).toEqual({ kind: "wait" })
	})

	test("signed out goes to sign-in and comes back to the same page", () => {
		expect(
			gateFor({
				...signedIn,
				session: "signedOut",
				path: "/recipes/r1",
				href: "/recipes/r1?servings=2",
			}),
		).toEqual({ kind: "signIn", next: "/recipes/r1?servings=2" })
	})

	test("signed out at the start goes to sign-in with no return path", () => {
		expect(gateFor({ ...signedIn, session: "signedOut", path: "/", href: "/" })).toEqual({
			kind: "signIn",
			next: "/",
		})
	})

	test("no household shows the recovery screen, except on the way to deleting the account", () => {
		expect(gateFor({ ...signedIn, households: "none", path: "/plan", href: "/plan" })).toEqual({
			kind: "noHousehold",
		})
		for (const path of ["/settings/account", "/settings/delete-account"])
			expect(gateFor({ ...signedIn, households: "none", path, href: path }), path).toEqual({
				kind: "enter",
			})
	})

	test("while households load, the app shows (no spinner on the happy path)", () => {
		expect(gateFor({ ...signedIn, households: "unknown", path: "/plan", href: "/plan" })).toEqual({
			kind: "enter",
		})
	})

	test("a household that needs onboarding is sent there, but onboarding and Settings stay open", () => {
		expect(gateFor({ ...signedIn, onboarding: "needed", path: "/plan", href: "/plan" })).toEqual({
			kind: "onboarding",
			to: "/onboarding/who",
		})
		for (const path of [
			"/onboarding/who",
			"/onboarding/table",
			"/settings/account",
			"/save/banana-bread",
		])
			expect(gateFor({ ...signedIn, onboarding: "needed", path, href: path }), path).toEqual({
				kind: "enter",
			})
	})

	test("no household outranks onboarding", () => {
		expect(
			gateFor({ ...signedIn, households: "none", onboarding: "needed", path: "/", href: "/" }),
		).toEqual({ kind: "noHousehold" })
	})
})

describe("sign-up forms are checked before they are sent, with the backend's limits", () => {
	const good = { name: "Ana", email: "ana@example.com", password: "long enough" }

	test("a complete form passes, trimmed", () => {
		expect(checkSignUp({ ...good, name: "  Ana ", email: " Ana@Example.com " })).toEqual({
			ok: true,
			value: { name: "Ana", email: "ana@example.com", password: "long enough" },
		})
	})

	test("each field says what to fix, beside itself", () => {
		expect(checkSignUp({ name: " ", email: "ana@", password: "short" })).toEqual({
			ok: false,
			errors: {
				name: "Enter your name.",
				email: "Enter a valid email address.",
				password: "Use at least 8 characters.",
			},
		})
	})

	test("the backend's upper limits hold here too", () => {
		expect(checkSignUp({ ...good, password: "x".repeat(129) })).toEqual({
			ok: false,
			errors: { password: "Use at most 128 characters." },
		})
		expect(checkSignUp({ ...good, name: "A".repeat(81) })).toEqual({
			ok: false,
			errors: { name: "Use at most 80 characters." },
		})
	})
})

describe("claim refusals", () => {
	test("a used or replaced link says so plainly", () => {
		expect(claimRefusal("claim_invalid", "x")).toEqual({
			message: "This claim link doesn't work. It may be copied wrong, or a newer link replaced it.",
		})
		expect(claimRefusal("claim_expired", "x")).toEqual({
			message: "This claim link has expired. Claim links last 24 hours, so make a new one.",
		})
	})

	test("losing a race to another claim points to sign-in", () => {
		expect(claimRefusal("claim_taken", "x")).toEqual({
			message: "This Buna was just claimed. If that was you, sign in.",
			signIn: true,
		})
	})

	test("an address already here belongs to the email field and points to sign-in", () => {
		expect(claimRefusal("claim_email_in_use", "x")).toEqual({
			message: "An account with this email already exists here. Sign in instead.",
			field: "email",
			signIn: true,
		})
	})

	test("a field problem from the backend lands on that field", () => {
		expect(claimRefusal("invalid_input", "Enter a valid email address.")).toEqual({
			message: "Enter a valid email address.",
			field: "email",
		})
		expect(claimRefusal("invalid_input", "Use at least 8 characters for your password.")).toEqual({
			message: "Use at least 8 characters for your password.",
			field: "password",
		})
		expect(claimRefusal("invalid_input", "Enter your name.")).toEqual({
			message: "Enter your name.",
			field: "name",
		})
	})

	test("waiting cases say how long", () => {
		expect(claimRefusal("claim_in_progress", "x").message).toBe(
			"Someone is claiming this Buna right now. Try again in a couple of minutes.",
		)
		expect(claimRefusal("claim_rate_limited", "x").message).toBe(
			"Too many tries with this link. Wait an hour, then try again.",
		)
		expect(claimRefusal("signup_incomplete", "x").message).toBe(
			"We couldn't finish making your account. Try again in a minute.",
		)
	})

	test("an unknown code gets the calm generic line, never developer prose", () => {
		expect(claimRefusal("something_new", "Uncaught TypeError at line 4").message).toBe(
			"Something failed on our side, so try again in a minute.",
		)
	})
})

describe("invite refusals", () => {
	test("a dead invite asks for a new one", () => {
		expect(inviteRefusal("invite_expired", "x").message).toBe(
			"This invite has expired. Ask for a new one.",
		)
		expect(inviteRefusal("invite_revoked", "x").message).toBe(
			"This invite was withdrawn. Ask for a new one.",
		)
		expect(inviteRefusal("invite_invalid", "x").message).toBe(
			"This invite link doesn't work. Ask for a new one.",
		)
	})

	test("an existing account signs in first", () => {
		expect(inviteRefusal("email_in_use", "x")).toEqual({
			message: "An account with this email already exists. Sign in, then open the invite again.",
			field: "email",
			signIn: true,
		})
		expect(inviteRefusal("invite_used", "x")).toEqual({
			message: "This invite has already been used. Sign in instead.",
			signIn: true,
		})
	})

	test("the account was made but the invite went away", () => {
		expect(inviteRefusal("account_made_invite_unavailable", "x")).toEqual({
			message:
				"Your account is ready, but this invite can no longer be used. Sign in and ask for a new one.",
			signIn: true,
		})
	})

	test("an invite for someone else's address names the email field", () => {
		expect(inviteRefusal("invite_email_mismatch", "x")).toEqual({
			message: "This invite was sent to a different email address.",
			field: "email",
		})
	})
})

describe("placing a refusal the action already worded", () => {
	test("keeps the words and finds the field and the sign-in offer", () => {
		const message = "An account with this email already exists here. Sign in instead."
		expect(placeRefusal("claim", "claim_email_in_use", message)).toEqual({
			message,
			field: "email",
			signIn: true,
		})
		expect(placeRefusal("invite", "invalid_input", "Enter a valid email address.")).toEqual({
			message: "Enter a valid email address.",
			field: "email",
		})
	})

	test("a code the forms don't know (no auth, a dropped connection) covers the whole form", () => {
		expect(placeRefusal("claim", "auth_unavailable", "Signing in isn't ready yet.")).toEqual({
			message: "Signing in isn't ready yet.",
		})
	})
})

test("an invite that was used, expired or withdrawn says so before anyone types", () => {
	expect(closedInvite("pending")).toBeNull()
	expect(closedInvite("accepted")?.message).toBe(
		"This invite has already been used. Sign in instead.",
	)
	expect(closedInvite("expired")?.message).toBe("This invite has expired. Ask for a new one.")
	expect(closedInvite("revoked")?.message).toBe("This invite was withdrawn. Ask for a new one.")
})
