import { expect, test } from "vitest"
import { agentAt, logoOf } from "./agent-sites"

test.each([
	["claude.ai", "claude"],
	["claude.com", "claude"],
	["chatgpt.com", "chatgpt"],
	["grok.com", "grok"],
	["x.ai", "grok"],
	["www.perplexity.ai", "perplexity"],
	["callback.mistral.ai", "mistral"],
	["manus.im", "manus"],
])("%s is known", (host, mark) => {
	expect(agentAt(host)?.mark).toBe(mark)
})

test("on the person's own computer it is the maker's program, or nobody's", () => {
	expect(agentAt("claude.ai", true)?.name).toBe("Claude Code")
	expect(agentAt("cursor.com", true)?.name).toBe("Cursor")
	expect(agentAt("chatgpt.com", true)).toBeUndefined()
})

test.each([
	"evil-chatgpt.com",
	"chatgpt.com.evil.example",
	"www.claude.ai",
	"claude.ai:8443",
	"Claude",
	"constructor",
	// Others sign in there as well.
	"cursor.com",
	"www.cursor.com",
	"oauth-redirect.googleusercontent.com",
	"",
	null,
	undefined,
])("%s is nobody's", (host) => {
	expect(agentAt(host)).toBeUndefined()
})

const HOME = { onThisComputer: true }

test.each([
	[
		"a proven site, whatever it calls itself",
		{ name: "My helper", provenHost: "chatgpt.com" },
		"chatgpt",
	],
	[
		"Claude Code, by its maker's site",
		{ name: "Anything", provenHost: "claude.ai", ...HOME },
		"claudeCode",
	],
	["a program at home, by its name", { name: "Codex", ...HOME }, "codex"],
	["the second of its name", { name: "Hermes 2", ...HOME }, "hermes"],
	[
		"Gemini, which signs in where all of Google does",
		{ name: "Google Gemini", provenHost: "oauth-redirect.googleusercontent.com" },
		"gemini",
	],
	["Cursor, by its site and its name", { name: "Cursor 2", provenHost: "cursor.com" }, "cursor"],
])("a connected agent's logo: %s", (_why, agent, mark) => {
	expect(logoOf(agent)).toBe(mark)
})

test.each([
	["only calls itself so", { name: "Claude" }],
	["a site that borrows a program's name", { name: "Codex", provenHost: "evil.example" }],
	["a site whose program runs at home", { name: "Codex", provenHost: "evil.example", ...HOME }],
	[
		"somebody's own Google project",
		{ name: "Claude", provenHost: "oauth-redirect.googleusercontent.com" },
	],
	["another app at Cursor's site", { name: "Grok", provenHost: "www.cursor.com" }],
	["another name that only begins the same", { name: "Goosebumps", ...HOME }],
	["a chat app's name at home", { name: "ChatGPT", ...HOME }],
	["without a name", HOME],
])("no logo: %s", (_why, agent) => {
	expect(logoOf(agent)).toBeUndefined()
})
