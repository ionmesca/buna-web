// The sites of the agents Buna knows, each written out. An app chooses its own name, so its name proves
// nothing; a site does, and only when it is exactly one of these ("evil-chatgpt.com" ends the same way).
export interface KnownAgent {
	name: string
	mark: "claude" | "chatgpt" | "grok" | "claudeCode"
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

const SITES: ReadonlyMap<string, KnownAgent> = new Map([
	["claude.ai", CLAUDE],
	["claude.com", CLAUDE],
	["chatgpt.com", CHATGPT],
	["grok.com", GROK],
	["x.ai", GROK],
])

// The ones that run on the person's own computer and are described on their maker's site. Another program
// there can use the same description, so whoever shows one of these also says that it runs there.
const PROGRAMS: ReadonlyMap<string, KnownAgent> = new Map([
	["claude.ai", CLAUDE_CODE],
	["claude.com", CLAUDE_CODE],
])

/** Whose app this is, by the site the backend vouches for. Nothing for any other. */
export function agentAt(
	host: string | null | undefined,
	onThisComputer = false,
): KnownAgent | undefined {
	return host ? (onThisComputer ? PROGRAMS : SITES).get(host) : undefined
}
