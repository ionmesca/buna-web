// Which connection means that the agent they picked is in.
import { expect, test } from "vitest"
import { connectedTokensSchema } from "@/backend/schemas/settings"
import { agentOf } from "./agents"
import { connectedAs } from "./connected"

const tokens = (...rows: Array<{ id: string; provenHost?: string; onThisComputer?: boolean }>) =>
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
	expect(connectedAs(agentOf("claude"), tokens(fromClaude), [])).toBe("Claude")
	expect(connectedAs(agentOf("claude"), tokens(fromClaude), ["t1"])).toBe("Claude")
	expect(connectedAs(agentOf("duet"), tokens(fromClaude), ["t1"])).toBe("Claude Duet")
	expect(connectedAs(agentOf("dot"), tokens(fromChatGPT), ["t2"])).toBe("Dot")
})

test("what an app calls itself proves nothing: one from before is somebody else's", () => {
	expect(
		connectedAs(agentOf("claude"), tokens(fromChatGPT, fromElsewhere), ["t2", "t3"]),
	).toBeNull()
	expect(connectedAs(agentOf("gemini"), tokens(fromClaude), ["t1"])).toBeNull()
})

test("another one than they picked, connected while the page waits, is called by its own name", () => {
	expect(connectedAs(agentOf("claude"), tokens(fromChatGPT), [])).toBe("ChatGPT")
	const code = { ...fromClaude, onThisComputer: true }
	expect(connectedAs(agentOf("claude"), tokens(code), [])).toBe("Claude Code")
	// Without a site Buna knows, it is the one they picked.
	expect(connectedAs(agentOf("claude"), tokens(fromElsewhere), [])).toBe("Claude")
})

test("one whose site Buna doesn't know is told by a connection of that kind", () => {
	expect(connectedAs(agentOf("gemini"), tokens(fromElsewhere), ["t3"])).toBe("Gemini")
})
