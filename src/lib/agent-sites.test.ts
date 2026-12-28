import { expect, test } from "vitest"
import { agentAt } from "./agent-sites"

test.each([
	["claude.ai", "claude"],
	["claude.com", "claude"],
	["chatgpt.com", "chatgpt"],
	["grok.com", "grok"],
	["x.ai", "grok"],
])("%s is known", (host, mark) => {
	expect(agentAt(host)?.mark).toBe(mark)
})

test("on the person's own computer it is the maker's program, or nobody's", () => {
	expect(agentAt("claude.ai", true)?.name).toBe("Claude Code")
	expect(agentAt("chatgpt.com", true)).toBeUndefined()
})

test.each([
	"evil-chatgpt.com",
	"chatgpt.com.evil.example",
	"www.claude.ai",
	"claude.ai:8443",
	"Claude",
	"constructor",
	"",
	null,
	undefined,
])("%s is nobody's", (host) => {
	expect(agentAt(host)).toBeUndefined()
})
