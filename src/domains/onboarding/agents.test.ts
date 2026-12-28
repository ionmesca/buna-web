// The agents a person can pick, and the one message that connects any of them.
import { expect, test } from "vitest"
import {
	agentOf,
	FIRST_AGENTS,
	firstMessage,
	isAgentKey,
	OTHER_AGENTS,
	setUpMessage,
} from "./agents"

test("the two most people talk to come first; the rest are one sheet away, none twice", () => {
	expect(FIRST_AGENTS.map((agent) => agent.name)).toEqual(["ChatGPT", "Claude"])
	const keys = [...FIRST_AGENTS, ...OTHER_AGENTS].map((agent) => agent.key)
	expect(new Set(keys).size).toBe(keys.length)
	expect(keys).not.toContain("buna")
})

test("the message says where Buna is, who does the clicks, and what to do then", () => {
	const message = firstMessage("https://buna.example.test/mcp")
	expect(message).toMatch(
		/^Connect Buna, our household's app for meals, recipes and shopping, to you\./,
	)
	expect(message).toContain("https://buna.example.test/mcp")
	expect(message).toContain("one click at a time")
	expect(message).toContain("bring any dinners we've planned")
	// Connected by hand, only the second half is left to say.
	expect(message.endsWith(setUpMessage.replace("In Buna, ", "Then "))).toBe(true)
})

test("only an agent Buna knows is read back from a kept draft", () => {
	expect(isAgentKey("claude")).toBe(true)
	expect(isAgentKey("toString")).toBe(false)
	expect(isAgentKey(null)).toBe(false)
	expect(agentOf("buna").opens).toBeUndefined()
})
