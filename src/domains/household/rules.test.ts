// The instance owner's setup checklist. Pure; the expected values are written out.
import { describe, expect, test } from "vitest"
import { setupChecklist, setupDone } from "./rules"

describe("setup checklist", () => {
	const none = {
		agentKeySet: false,
		voiceKeySet: false,
		emailKeySet: false,
		webSearchKeySet: false,
		invitesSent: false,
	}

	test("a fresh instance has only the claim done", () => {
		const list = setupChecklist(none, { emailSkipped: false })
		expect(list.map((item) => [item.id, item.done])).toEqual([
			["own", true],
			["agent", false],
			["voice", false],
			["email", false],
			["invite", false],
		])
		expect(setupDone(none)).toBe(false)
	})

	test("email counts as done once skipped on this device", () => {
		const list = setupChecklist(none, { emailSkipped: true })
		expect(list.find((item) => item.id === "email")?.done).toBe(true)
	})

	test("setup is done when the agent and voice keys are set, email is set or skipped, and someone was invited", () => {
		const ready = { ...none, agentKeySet: true, voiceKeySet: true, invitesSent: true }
		expect(setupDone(ready)).toBe(false)
		expect(setupDone(ready, { emailSkipped: true })).toBe(true)
		expect(setupDone({ ...ready, emailKeySet: true })).toBe(true)
	})

	test("without the assistant, owning, connecting your own agent and inviting are the whole setup", () => {
		const list = setupChecklist(none, { assistant: false })
		expect(list.map((item) => [item.id, item.done])).toEqual([
			["own", true],
			["connect", false],
			["invite", false],
		])
		const invited = { ...none, invitesSent: true }
		expect(setupDone(invited, { assistant: false })).toBe(false)
		expect(setupDone({ ...invited, ownAgentConnected: true }, { assistant: false })).toBe(true)
	})

	test("web search is not a checklist row; it is optional", () => {
		const list = setupChecklist({ ...none, webSearchKeySet: true }, { emailSkipped: false })
		expect(list).toHaveLength(5)
		expect(list.filter((item) => item.done)).toHaveLength(1)
	})
})
