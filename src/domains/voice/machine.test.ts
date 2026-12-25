// The call's pure rules: refusals, terminal failures, the turn plane and the bar's line.
import { expect, test } from "vitest"
import { deriveTurn, isTerminal, phaseLine, phaseRetries, startError, voicePhase } from "./machine"

test.each([
	["denied", "Buna can't hear you. Allow the microphone for this site in your browser.", false],
	["prompt", "Allow microphone. Tap to retry.", true],
	[undefined, "Allow microphone. Tap to retry.", true],
	["granted", "Allow microphone. Tap to retry.", true],
] as const)(
	"a blocked microphone with permission %s maps its next step",
	(permission, text, retry) => {
		const failed = { kind: "failed", reason: "micBlocked" } as const
		expect(phaseLine(failed, permission)).toBe(text)
		expect(phaseRetries(failed, permission)).toBe(retry)
	},
)

test.each([
	["not_entitled", "notEntitled"],
	["agent_disabled", "notEntitled"],
	["s2s_disabled", "notEntitled"],
	["engine_realtime", "notEntitled"],
	["consent_required", "micBlocked"],
	["unauthenticated", "signedOut"],
	["rate_limited", "rateLimited"],
	["quota_exceeded", "outOfMinutes"],
	["in_app_agent_disabled", "notEntitled"],
	["upstream_failed", "unknown"],
	["bad_offer", "unknown"],
	["voice_not_configured", "unknown"],
	["superseded", "unknown"],
	[undefined, "unknown"],
] as const)("a %s refusal reads as %s", (code, reason) => {
	expect(startError(code)).toBe(reason)
})

test("only a lost line or an unknown failure is worth a silent rebuild", () => {
	expect(isTerminal("connectionLost")).toBe(false)
	expect(isTerminal("unknown")).toBe(false)
	expect(isTerminal("rateLimited")).toBe(true)
	expect(isTerminal("micBlocked")).toBe(true)
})

test("speaking beats the person's words, which beat the work in flight", () => {
	const base = {
		speaking: false,
		awaitingAnswer: false,
		sinceInputMs: Infinity,
		workInFlight: false,
	}
	expect(deriveTurn({ ...base, speaking: true, sinceInputMs: 0 })).toBe("speaking")
	expect(deriveTurn({ ...base, awaitingAnswer: true, sinceInputMs: 700 })).toBe("committing")
	expect(deriveTurn({ ...base, sinceInputMs: 100, workInFlight: true })).toBe("listening")
	expect(deriveTurn({ ...base, workInFlight: true })).toBe("executing")
	expect(deriveTurn(base)).toBe("idle")
})

const live = { state: "live" } as const
const phase = (over: Partial<Parameters<typeof voicePhase>[0]>) =>
	voicePhase({
		connection: live,
		turn: "idle",
		silenced: false,
		reconnecting: false,
		quietWarning: false,
		words: "",
		reply: null,
		...over,
	})

test.each([
	[{ connection: { state: "idle" } } as const, null],
	[{ connection: { state: "connecting" } } as const, "Connecting…"],
	[{ connection: { state: "connecting" }, reconnecting: true } as const, "Reconnecting…"],
	[{}, "Listening…"],
	[{ words: "Add limes" }, "Add limes"],
	[{ quietWarning: true }, "Voice ends soon."],
	[{ quietWarning: true, words: "Add" }, "Add"],
	[{ turn: "executing" } as const, "Working on it…"],
	[{ turn: "speaking", reply: "Limes are on your list." } as const, "Limes are on your list."],
	[{ turn: "speaking", silenced: true } as const, "Buna stopped. Listening…"],
	[
		{ connection: { state: "error", reason: "connectionLost" } } as const,
		"Lost connection. Tap to retry.",
	],
	[
		{ connection: { state: "error", reason: "micBlocked" } } as const,
		"Allow microphone. Tap to retry.",
	],
	[
		{ connection: { state: "error", reason: "notEntitled" } } as const,
		"Voice isn't enabled for this household yet.",
	],
])("the bar reads %o as %s", (over, line) => {
	const resolved = phase(over)
	expect(resolved ? phaseLine(resolved) : null).toBe(line)
})
