// The agents a person may plan with, and the one message that connects any of them. Pure: no React.
// What an agent is told stays the person's own words, sent from their side; never a key or a token.
import type { KnownAgent } from "@/lib/agent-sites"

export type AgentKey =
	| "chatgpt"
	| "claude"
	| "buna"
	| "grok"
	| "dot"
	| "muse"
	| "duet"
	| "gemini"
	| "hermes"

export interface PlanningAgent {
	key: AgentKey
	name: string
	/** Where a new chat starts; left out for one that lives in an app of its own. */
	opens?: string
	/** Who can connect it, where not everybody can: its plans, as in Settings › Agents. */
	note?: string
	/** Whose site its connection comes from, where Buna knows it (lib/agent-sites.ts). */
	mark?: KnownAgent["mark"]
	/** Its steps in Settings › Agents (settings/agent-setup.ts). */
	steps?: "claudeAI" | "chatgpt" | "grok"
}

const AGENTS: Record<AgentKey, PlanningAgent> = {
	chatgpt: {
		key: "chatgpt",
		name: "ChatGPT",
		note: "On Pro, Business, Enterprise, Edu",
		opens: "https://chatgpt.com/",
		mark: "chatgpt",
		steps: "chatgpt",
	},
	claude: {
		key: "claude",
		name: "Claude",
		opens: "https://claude.ai/new",
		mark: "claude",
		steps: "claudeAI",
	},
	buna: { key: "buna", name: "Buna" },
	grok: { key: "grok", name: "Grok", opens: "https://grok.com/", mark: "grok", steps: "grok" },
	// It uses what ChatGPT is connected to.
	dot: { key: "dot", name: "Dot", mark: "chatgpt" },
	muse: { key: "muse", name: "Muse" },
	duet: { key: "duet", name: "Claude Duet", mark: "claude", steps: "claudeAI" },
	gemini: { key: "gemini", name: "Gemini", opens: "https://gemini.google.com/app" },
	hermes: { key: "hermes", name: "Hermes" },
}

/** The two most people already talk to. */
export const FIRST_AGENTS: readonly PlanningAgent[] = [AGENTS.chatgpt, AGENTS.claude]
export const OTHER_AGENTS: readonly PlanningAgent[] = [
	AGENTS.grok,
	AGENTS.dot,
	AGENTS.muse,
	AGENTS.duet,
	AGENTS.gemini,
	AGENTS.hermes,
]

export const isAgentKey = (key: unknown): key is AgentKey =>
	typeof key === "string" && Object.hasOwn(AGENTS, key)

export const agentOf = (key: AgentKey): PlanningAgent => AGENTS[key]

const SET_UP =
	"set up our kitchen with what you already know about us, and bring any dinners we've planned."

/** What is left to say once a person connected it by hand. */
export const setUpMessage = `In Buna, ${SET_UP}`

/** What the person pastes: it connects Buna, says who does which click, and starts the set-up. */
export function firstMessage(address: string): string {
	return [
		`Connect Buna, our household's app for meals, recipes and shopping, to you. It's an MCP server at ${address} and I sign in with my browser.`,
		"If you can add it yourself, do it. If not, take me through it one click at a time. I'll tell you here when it's in.",
		`Then ${SET_UP}`,
	].join(" ")
}
