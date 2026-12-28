import { describe, expect, test } from "vitest"
import {
	AGENT_CLIENTS,
	agentSetupPrompt,
	clientSetup,
	KEY_CLIENTS,
	keyClient,
	maskToken,
} from "./agent-setup"

const URL = "https://api.example.org/mcp"

describe("the paste-first prompt", () => {
	test("names the server, the address and the commands, and asks for no secret", () => {
		const prompt = agentSetupPrompt(URL)
		expect(prompt).toContain(`URL: ${URL}`)
		expect(prompt).toContain(`claude mcp add --transport http --scope user buna ${URL}`)
		expect(prompt).toContain(`codex mcp add buna --url ${URL}`)
		expect(prompt).toContain("No token or secret is needed here.")
		expect(prompt).not.toMatch(/—|!/)
	})
})

describe("each assistant's card", () => {
	test("the ones anybody can connect come first", () => {
		expect(AGENT_CLIENTS.map((client) => client.title)).toEqual([
			"Claude",
			"ChatGPT",
			"Grok",
			"Claude Code",
			"Codex",
			"Cursor",
		])
	})

	test("Claude Code installs for the user, so Buna is there in every folder", () => {
		expect(clientSetup("claudeCode", URL)).toMatchObject({
			kind: "commands",
			text: `claude mcp add --transport http --scope user buna ${URL}`,
			note: "Then type /mcp, pick buna, and choose Allow in your browser.",
		})
	})

	test("Codex adds then logs in", () => {
		expect(clientSetup("codex", URL)).toMatchObject({
			kind: "commands",
			text: `codex mcp add buna --url ${URL}\ncodex mcp login buna`,
		})
	})

	test("Cursor's link carries the address as base64 config", () => {
		const card = clientSetup("cursor", URL)
		if (card.kind !== "handoff") throw new Error("cursor is a handoff")
		const config = new URLSearchParams(card.copies.split("?")[1]).get("config") ?? ""
		expect(
			card.copies.startsWith("cursor://anysphere.cursor-deeplink/mcp/install?name=buna&"),
		).toBe(true)
		expect(JSON.parse(atob(config))).toEqual({ url: URL })
		expect(card.address).toBe(URL)
	})

	test("Claude, ChatGPT and Grok are steps and the address", () => {
		for (const client of ["claudeAI", "chatgpt", "grok"] as const)
			expect(clientSetup(client, URL)).toMatchObject({ kind: "steps", address: URL })
	})
})

describe("a created token on screen", () => {
	test("shows its start and end only", () => {
		expect(maskToken("buna_live_abcdefghijklmnop1234")).toBe("buna_l••••••••1234")
		expect(maskToken("short")).toBe("••••••••")
	})
})

describe("an agent that connects with a key", () => {
	const KEY = "buna_0a1b"

	test("Claude Code gets the address and the key in one command", () => {
		expect(keyClient("claudeCode").text(URL, KEY)).toBe(
			`claude mcp add --transport http --scope user buna ${URL} --header "Authorization: Bearer ${KEY}"`,
		)
	})

	test("Codex and Cursor get what their settings files take", () => {
		expect(keyClient("codex").text(URL, KEY)).toBe(
			`[mcp_servers.buna]\nurl = "${URL}"\nhttp_headers = { Authorization = "Bearer ${KEY}" }`,
		)
		expect(JSON.parse(keyClient("cursor").text(URL, KEY))).toEqual({
			mcpServers: { buna: { url: URL, headers: { Authorization: `Bearer ${KEY}` } } },
		})
	})

	test("any other agent gets the address and the header", () => {
		expect(KEY_CLIENTS.at(-1)?.text(URL, KEY)).toBe(`${URL}\nAuthorization: Bearer ${KEY}`)
	})
})
