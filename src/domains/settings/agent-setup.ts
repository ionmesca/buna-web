// "Connect an agent", paste-first (native ConnectedAppModels.swift, decision
// connect-an-agent-paste-first): one prompt any assistant can follow to set itself up over MCP,
// and a card per assistant for people who prefer to do it themselves. Secret-free by
// construction: OAuth in the browser, never a token. Pure: no React, no backend.

export type AgentClient = "chatgpt" | "claudeAI" | "claudeCode" | "codex" | "cursor"

export const AGENT_CLIENTS: ReadonlyArray<{ id: AgentClient; title: string; subtitle?: string }> = [
	{ id: "chatgpt", title: "ChatGPT" },
	{
		id: "claudeAI",
		title: "Claude",
		subtitle: "Connectors are added on the web, then they appear in your Claude app.",
	},
	{
		id: "claudeCode",
		title: "Claude Code",
		subtitle: "Run this, then approve once in your browser.",
	},
	{ id: "codex", title: "Codex", subtitle: "Run these, then approve once in your browser." },
	{
		id: "cursor",
		title: "Cursor",
		subtitle: "Cursor runs on your computer, so we copy the link for you.",
	},
]

export type ClientSetup =
	| { kind: "steps"; steps: string[]; address: string }
	| { kind: "commands"; text: string; note?: string }
	| {
			kind: "handoff"
			button: string
			copies: string
			opens?: string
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
		case "chatgpt":
			return {
				kind: "steps",
				steps: [
					"Custom connections need a ChatGPT Business, Enterprise, or Edu workspace today.",
					"Workspace settings, then Apps, then Create. Paste the address below.",
					"Approve Buna in your browser when asked.",
				],
				address: url,
			}
		case "claudeAI":
			return {
				kind: "handoff",
				button: "Open claude.ai to connect",
				copies: url,
				opens: "https://claude.ai/settings/connectors?modal=add-custom-connector",
				captions: [
					"We copy the address for you. Paste it in the dialog that opens, then approve Buna.",
				],
			}
		case "claudeCode":
			return {
				kind: "commands",
				text: claudeCodeCommand(url),
				note: "Inside Claude Code, run /mcp, choose buna, then Authenticate.",
			}
		case "codex":
			return { kind: "commands", text: `codex mcp add buna --url ${url}\ncodex mcp login buna` }
		case "cursor":
			return {
				kind: "handoff",
				button: "Copy Add to Cursor link",
				copies: cursorDeepLink(url),
				captions: [
					"Open the link on your computer. Cursor asks to add Buna.",
					"If the link does not work, paste the address into Cursor's MCP settings.",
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
		"If you cannot edit config (ChatGPT, Claude apps): give me short step-by-step instructions for adding a custom connector with this URL in my app's settings.",
		"",
		"When connected: call a Buna tool and confirm you can see my household. If sign-in does not open, remove the saved buna server and add it again.",
	].join("\n")
}

/** A just-created token as the screen shows it: its first six and last four characters only. */
export function maskToken(token: string): string {
	if (token.length < 16) return "••••••••"
	return `${token.slice(0, 6)}••••••••${token.slice(-4)}`
}
