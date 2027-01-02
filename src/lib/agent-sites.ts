// The sites of the agents Buna knows, each written out. An app chooses its own name, so its name proves
// nothing; a site does, and only when it is exactly one of these ("evil-chatgpt.com" ends the same way).

/** Whose logo there is a picture of: public/art/agents/<mark>.webp. */
export const AGENT_MARKS = [
	"claude",
	"claudeCode",
	"duet",
	"chatgpt",
	"codex",
	"dot",
	"grok",
	"muse",
	"gemini",
	"geminiCli",
	"cursor",
	"goose",
	"hermes",
	"manus",
	"mistral",
	"openclaw",
	"opencode",
	"perplexity",
] as const
export type AgentMark = (typeof AGENT_MARKS)[number]

export interface KnownAgent {
	name: string
	mark: AgentMark
	/** Where a new chat with it starts. */
	opens?: string
}

const CLAUDE: KnownAgent = { name: "Claude", mark: "claude", opens: "https://claude.ai/new" }
const CHATGPT: KnownAgent = {
	name: "ChatGPT",
	mark: "chatgpt",
	opens: "https://chatgpt.com/",
}
const GROK: KnownAgent = { name: "Grok", mark: "grok", opens: "https://grok.com/" }
const CLAUDE_CODE: KnownAgent = { name: "Claude Code", mark: "claudeCode" }
const CURSOR: KnownAgent = { name: "Cursor", mark: "cursor" }

const SITES: ReadonlyMap<string, KnownAgent> = new Map([
	["claude.ai", CLAUDE],
	["claude.com", CLAUDE],
	["chatgpt.com", CHATGPT],
	["grok.com", GROK],
	["x.ai", GROK],
	[
		"www.perplexity.ai",
		{ name: "Perplexity", mark: "perplexity", opens: "https://www.perplexity.ai/" },
	],
	[
		"callback.mistral.ai",
		{ name: "Mistral", mark: "mistral", opens: "https://chat.mistral.ai/chat" },
	],
	["manus.im", { name: "Manus", mark: "manus", opens: "https://manus.im/app" }],
])

// The ones that run on the person's own computer and are described on their maker's site. Another program
// there can use the same description, so whoever shows one of these also says that it runs there.
const PROGRAMS: ReadonlyMap<string, KnownAgent> = new Map([
	["claude.ai", CLAUDE_CODE],
	["claude.com", CLAUDE_CODE],
	["cursor.com", CURSOR],
	["www.cursor.com", CURSOR],
])

/** Whose app this is, by the site the backend vouches for. Nothing for any other. */
export function agentAt(
	host: string | null | undefined,
	onThisComputer = false,
): KnownAgent | undefined {
	return host ? (onThisComputer ? PROGRAMS : SITES).get(host) : undefined
}

// Where others sign in as well: anybody's Google project at Google's address, and Grok has used Cursor's.
// Together with the right name that is enough for a picture, never for saying who it is.
const SHARED: ReadonlyMap<string, readonly [starts: RegExp, AgentMark]> = new Map([
	["oauth-redirect.googleusercontent.com", [/^(gemini|google)\b/i, "gemini"]],
	["cursor.com", [/^cursor\b/i, "cursor"]],
	["www.cursor.com", [/^cursor\b/i, "cursor"]],
])

// How the ones without a site of their own begin their name. That counts only for what runs on the person's
// own computer and has no site at all: a site can name its apps as it likes, so there only the site decides.
const NAMED: ReadonlyArray<readonly [starts: RegExp, AgentMark]> = [
	[/^claude code\b/i, "claudeCode"],
	[/^codex\b/i, "codex"],
	[/^cursor\b/i, "cursor"],
	[/^gemini\b/i, "geminiCli"],
	[/^goose\b/i, "goose"],
	[/^hermes\b/i, "hermes"],
	[/^openclaw\b/i, "openclaw"],
	[/^opencode\b/i, "opencode"],
]

/** An agent that is connected already, as the backend describes it. */
export interface ConnectedAgent {
	name?: string | null
	provenHost?: string | null
	onThisComputer?: boolean | null
}

/** Whose logo stands beside a connected agent. Without one it goes by a face of Buna's (AgentTile). */
export function logoOf({
	name,
	provenHost,
	onThisComputer,
}: ConnectedAgent): AgentMark | undefined {
	const named = ([starts]: readonly [RegExp, AgentMark]) => starts.test(name ?? "")
	if (!provenHost) return onThisComputer ? NAMED.find(named)?.[1] : undefined
	const shared = SHARED.get(provenHost)
	return (
		agentAt(provenHost, onThisComputer === true)?.mark ??
		(shared && named(shared) ? shared[1] : undefined)
	)
}

/** A name by its letters and numbers: Settings says "Kitchen bot (2)" where Activity says "Kitchen bot 2". */
export const plainName = (name: string) =>
	name
		.toLowerCase()
		.match(/[\p{L}\p{M}\p{N}]/gu)
		?.join("") ?? ""
