// "Connect an agent" (native ConnectedAppModels.swift): a card per assistant with its few steps, and
// one prompt any assistant can follow to set itself up over MCP. Secret-free by construction: OAuth
// in the browser, never a token. Pure: no React, no backend.

export type AgentClient = "claudeAI" | "chatgpt" | "grok" | "claudeCode" | "codex" | "cursor"

export const AGENT_CLIENTS: ReadonlyArray<{ id: AgentClient; title: string; subtitle?: string }> = [
	{ id: "claudeAI", title: "Claude" },
	{
		id: "chatgpt",
		title: "ChatGPT",
		subtitle: "On Pro, Business, Enterprise and Edu. At work, an admin may have to add it.",
	},
	{ id: "grok", title: "Grok" },
	{ id: "claudeCode", title: "Claude Code", subtitle: "Run this in your terminal." },
	{ id: "codex", title: "Codex", subtitle: "Run these in your terminal." },
	{ id: "cursor", title: "Cursor" },
]

export type ClientSetup =
	| { kind: "steps"; steps: string[]; address: string }
	| { kind: "commands"; text: string; note?: string }
	| {
			kind: "handoff"
			button: string
			copies: string
			captions: string[]
			address?: string
	  }

const claudeCodeCommand = (url: string) =>
	`claude mcp add --transport http --scope user buna ${url}`

/** Cursor's one-tap install link: the server config, base64'd, built from the live address. */
function cursorDeepLink(url: string): string {
	const config = btoa(JSON.stringify({ url }))
	return `cursor://anysphere.cursor-deeplink/mcp/install?name=buna&config=${encodeURIComponent(config)}`
}

export function clientSetup(client: AgentClient, url: string): ClientSetup {
	switch (client) {
		case "claudeAI":
			return {
				kind: "steps",
				steps: [
					"In Claude, open Plugins, press Add, then Add custom connector.",
					"Paste the address, press Continue, then Add.",
					"Press Connect, then choose Allow when Buna asks.",
				],
				address: url,
			}
		case "chatgpt":
			return {
				kind: "steps",
				steps: [
					"On chatgpt.com, open Plugins, press Add, then Add custom MCP server.",
					"Name it Buna, paste the address, tick I understand, then press Create as a plugin.",
					"Choose Allow when Buna asks.",
				],
				address: url,
			}
		case "grok":
			return {
				kind: "steps",
				steps: [
					"In Grok's connectors, press New Connector.",
					"Choose Custom and paste the address.",
					"Choose Allow when Buna asks.",
				],
				address: url,
			}
		case "claudeCode":
			return {
				kind: "commands",
				text: claudeCodeCommand(url),
				note: "Then type /mcp, pick buna, and choose Allow in your browser.",
			}
		case "codex":
			return {
				kind: "commands",
				text: `codex mcp add buna --url ${url}\ncodex mcp login buna`,
				note: "Then choose Allow in your browser.",
			}
		case "cursor":
			return {
				kind: "handoff",
				button: "Copy Add to Cursor link",
				copies: cursorDeepLink(url),
				captions: [
					"Open the link on your computer. Cursor asks to add Buna.",
					"If the link doesn't work, paste the address into Cursor's MCP settings.",
				],
				address: url,
			}
	}
}

/** The one prompt a person pastes into any assistant; it teaches the assistant to set itself up. */
export function agentSetupPrompt(url: string): string {
	return [
		"Connect yourself to Buna, my family food app, over MCP.",
		"",
		"Server name: buna",
		`URL: ${url}`,
		"Transport: streamable HTTP",
		"Auth: OAuth 2.1. I approve access in my browser. No token or secret is needed here.",
		"",
		"If you are Claude Code:",
		`Run: ${claudeCodeCommand(url)}`,
		"Then tell me to run /mcp, pick buna, and authenticate.",
		"",
		"If you are Codex:",
		`Run: codex mcp add buna --url ${url}`,
		"Then run: codex mcp login buna",
		"",
		"If you are Cursor:",
		`Add to ~/.cursor/mcp.json: {"mcpServers":{"buna":{"url":"${url}"}}}`,
		"",
		"If you cannot edit config (ChatGPT, Claude or Grok apps): give me short step-by-step instructions for adding a custom connector with this URL in my app's settings.",
		"",
		"When connected: call a Buna tool and confirm you can see my household. If sign-in does not open, remove the saved buna server and add it again.",
	].join("\n")
}

/** A just-created token as the screen shows it: its first six and last four characters only. */
export function maskToken(token: string): string {
	if (token.length < 16) return "••••••••"
	return `${token.slice(0, 6)}••••••••${token.slice(-4)}`
}

/** An agent that connects with a key: a self-hosted Buna has no sign-in to approve it with. */
export type KeyClient = "claudeCode" | "codex" | "cursor" | "other"

export interface KeySetup {
	id: KeyClient
	/** On its button. */
	title: string
	/** The name its key starts with. */
	name: string
	/** Where what it copies goes. */
	how: string
	text(url: string, key: string): string
}

const KEY_SETUPS: Record<KeyClient, KeySetup> = {
	claudeCode: {
		id: "claudeCode",
		title: "Claude Code",
		name: "Claude Code",
		how: "Run this in your terminal.",
		text: (url, key) => `${claudeCodeCommand(url)} --header "Authorization: Bearer ${key}"`,
	},
	codex: {
		id: "codex",
		title: "Codex",
		name: "Codex",
		how: "Add this to ~/.codex/config.toml, then start Codex again.",
		text: (url, key) =>
			`[mcp_servers.buna]\nurl = "${url}"\nhttp_headers = { Authorization = "Bearer ${key}" }`,
	},
	cursor: {
		id: "cursor",
		title: "Cursor",
		name: "Cursor",
		how: "Add this to ~/.cursor/mcp.json, then start Cursor again.",
		text: (url, key) =>
			JSON.stringify(
				{ mcpServers: { buna: { url, headers: { Authorization: `Bearer ${key}` } } } },
				null,
				2,
			),
	},
	other: {
		id: "other",
		title: "Other",
		name: "My agent",
		how: "For any agent that takes an MCP address and a header.",
		text: (url, key) => `${url}\nAuthorization: Bearer ${key}`,
	},
}

export const KEY_CLIENTS: readonly KeySetup[] = Object.values(KEY_SETUPS)

export const keyClient = (id: KeyClient): KeySetup => KEY_SETUPS[id]
