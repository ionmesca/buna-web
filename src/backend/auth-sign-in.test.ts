// What a failed code sign-in says to the person (auth-sign-in.ts).
import { expect, test } from "vitest"
import { CODE_COPY, codeAnswerFrom, sendCodeAnswerFrom } from "./auth-sign-in"

test("asking for a code: a rate limit, codes switched off, a bad address", () => {
	expect(sendCodeAnswerFrom({ error: null })).toEqual({ ok: true })
	expect(sendCodeAnswerFrom({ error: { status: 429 } })).toMatchObject({
		message: CODE_COPY.tooManyCodes,
	})
	expect(sendCodeAnswerFrom({ error: { status: 404 } })).toMatchObject({
		code: "codes_unavailable",
	})
	expect(sendCodeAnswerFrom({ error: { status: 400, code: "INVALID_EMAIL" } })).toMatchObject({
		message: CODE_COPY.invalidEmail,
	})
	expect(sendCodeAnswerFrom({ error: { status: 0 } })).toMatchObject({ code: "unreachable" })
})

test("signing in with a code: wrong, expired, out of tries", () => {
	expect(codeAnswerFrom({ error: { status: 400, code: "INVALID_OTP" } })).toMatchObject({
		message: CODE_COPY.wrongCode,
	})
	expect(codeAnswerFrom({ error: { status: 400, code: "OTP_EXPIRED" } })).toMatchObject({
		message: CODE_COPY.expiredCode,
	})
	expect(codeAnswerFrom({ error: { status: 403, code: "TOO_MANY_ATTEMPTS" } })).toMatchObject({
		message: CODE_COPY.spentCode,
	})
})
