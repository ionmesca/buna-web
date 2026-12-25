// Which installs have the assistant. Pure; the expected values are written out.
import { describe, expect, test } from "vitest"
import { answerOf } from "./assistant"

const ready = <T>(data: T) => ({ status: "ready", data })
const loading = { status: "loading" }
const failed = { status: "error" }
const selfHost = ready({ edition: "self_host" })

describe("whether an install has the assistant", () => {
	test("the hosted app always has it, whatever chat says", () => {
		expect(answerOf(ready({ edition: "cloud" }), loading)).toBe(true)
		expect(answerOf(ready({ edition: "cloud" }), ready({ enabled: false }))).toBe(true)
	})

	test("a self-hosted install has it only when it hosts the agent", () => {
		expect(answerOf(selfHost, ready({ enabled: true }))).toBe(true)
		expect(answerOf(selfHost, ready({ enabled: false }))).toBe(false)
	})

	test("no answer while a read loads; a failed read keeps every door", () => {
		expect(answerOf(loading, loading)).toBeUndefined()
		expect(answerOf(selfHost, loading)).toBeUndefined()
		expect(answerOf(failed, loading)).toBe(true)
		expect(answerOf(selfHost, failed)).toBe(true)
	})
})
