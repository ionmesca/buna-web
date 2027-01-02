// Which connection means that the agent they picked is in.
import { expect, test } from "vitest"
import { connectedTokensSchema } from "@/backend/schemas/settings"
import { agentOf } from "./agents"
import { connectedAs, logoByName } from "./connected"

const tokens = (
	...rows: Array<{ id: string; label?: string; provenHost?: string; onThisComputer?: boolean }>
) =>
	connectedTokensSchema.parse(
		rows.map(({ id, ...row }) => ({ _id: id, label: "Claude", createdAt: 1, ...row })),
	)
const fromClaude = { id: "t1", provenHost: "claude.ai" }
const fromChatGPT = { id: "t2", provenHost: "chatgpt.com" }
const fromElsewhere = { id: "t3", provenHost: "agent.example.test" }

test("nobody is in while nothing is connected", () => {
	expect(connectedAs(agentOf("claude"), [], [])).toBeNull()
	expect(connectedAs(agentOf("gemini"), [], [])).toBeNull()
})

test("its own site says it is in, also when they come back to the page later", () => {
	expect(connectedAs(agentOf("claude"), tokens(fromClaude), [])).toMatchObject({
		name: "Claude",
		mark: "claude",
	})
	expect(connectedAs(agentOf("claude"), tokens(fromClaude), ["t1"])).toMatchObject({
		name: "Claude",
		mark: "claude",
	})
	expect(connectedAs(agentOf("duet"), tokens(fromClaude), ["t1"])).toMatchObject({
		name: "Claude Duet",
		mark: "duet",
	})
	expect(connectedAs(agentOf("dot"), tokens(fromChatGPT), ["t2"])).toMatchObject({
		name: "Dot",
		mark: "dot",
	})
})

test("what an app calls itself proves nothing: one from before is somebody else's", () => {
	expect(
		connectedAs(agentOf("claude"), tokens(fromChatGPT, fromElsewhere), ["t2", "t3"]),
	).toBeNull()
	expect(connectedAs(agentOf("gemini"), tokens(fromClaude), ["t1"])).toBeNull()
})

test("another one than they picked, connected while the page waits, is called by its own name", () => {
	expect(connectedAs(agentOf("claude"), tokens(fromChatGPT), [])).toMatchObject({
		name: "ChatGPT",
		mark: "chatgpt",
	})
	const code = { ...fromClaude, onThisComputer: true }
	expect(connectedAs(agentOf("claude"), tokens(code), [])).toMatchObject({
		name: "Claude Code",
		mark: "claudeCode",
	})
	// From a site that says nothing about it, it goes by what it calls itself; without any site, it is the
	// one they picked.
	const robot = { ...fromElsewhere, label: "Kitchen bot" }
	expect(connectedAs(agentOf("claude"), tokens(robot), [])).toEqual({ name: "Kitchen bot" })
	const cursor = { id: "t4", label: "Cursor", provenHost: "cursor.com" }
	expect(connectedAs(agentOf("claude"), tokens(cursor), [])).toEqual({
		name: "Cursor",
		mark: "cursor",
	})
	expect(connectedAs(agentOf("claude"), tokens({ id: "t5", label: "My app" }), [])).toEqual({
		name: "Claude",
		mark: "claude",
	})
})

test("one whose site Buna doesn't know is told by a connection of that kind", () => {
	expect(connectedAs(agentOf("gemini"), tokens(fromElsewhere), ["t3"])).toMatchObject({
		name: "Gemini",
		mark: "gemini",
	})
})

test("the logo of an agent that gave only its name is the one its connections prove", () => {
	expect(logoByName("Claude", tokens(fromChatGPT, fromClaude))).toBeUndefined()
	expect(logoByName("Claude", tokens(fromClaude, { ...fromClaude, id: "t4" }))).toBe("claude")
	expect(logoByName("Claude 2", tokens({ ...fromClaude, label: "Claude (2)" }))).toBe("claude")
	expect(logoByName("Claude", tokens(fromElsewhere))).toBeUndefined()
	expect(logoByName("Claude helper", tokens(fromClaude))).toBeUndefined()
})
