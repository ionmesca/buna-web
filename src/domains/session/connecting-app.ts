// Which app is asking to connect. An app registers itself, so its name and picture prove nothing. The
// address it sends the person back to does: only the owner of chatgpt.com receives what is sent
// there. So the name and logo come from this list, matched on that address, and an app that calls
// itself "ChatGPT" from anywhere else gets neither.
import type { AppPreview } from "@/backend/schemas/approval"
import type { AgentMark } from "@/design-system/components/AgentLogo"

const AGENTS: ReadonlyArray<{ name: string; mark: AgentMark; hosts: readonly string[] }> = [
	{ name: "Claude", mark: "claude", hosts: ["claude.ai", "claude.com"] },
	{ name: "ChatGPT", mark: "chatgpt", hosts: ["chatgpt.com"] },
	{ name: "Grok", mark: "grok", hosts: ["grok.com", "x.ai"] },
]
const CLAUDE_HOSTS = ["claude.ai", "claude.com"]

export interface ConnectingApp {
	/** Its name, or nothing when only the app itself vouches for it. */
	name?: string
	/** Where the person is sent back to, as the page shows it. */
	place: string
	mark?: AgentMark
	/** One letter to stand in for a logo. */
	initial: string
	/** The one line under the address when Buna can't vouch for what is asking. */
	caution?: string
}

const STARTED_YOURSELF = "Only allow it if you started this yourself."

/** A name an app or tool gave itself, cut to something that can only be read as a name. */
export function claimedName(name: string) {
	const plain = name
		.replace(/\s+/g, " ")
		// Letters, numbers and plain marks only. Direction characters can reorder the words around
		// them, and anything that looks like a quote mark (some count as letters, from U+02B0) could
		// end the quoted name early and speak in Buna's voice.
		.replace(/[^\p{L}\p{M}\p{N} .,&+()_/-]|[\u02b0-\u02ff]/gu, "")
		.trim()
	return plain.length > 60 ? `${plain.slice(0, 59)}…` : plain
}

/**
 * Who is asking, judged by where the answer goes and never by what the app says about itself. The
 * backend only passes on addresses over HTTPS or on this computer, so a host here is that company's
 * own.
 */
export function connectingApp({ client, warnings }: AppPreview): ConnectingApp {
	const known = AGENTS.find((agent) => agent.hosts.includes(client.redirectHost))
	if (known)
		return { name: known.name, mark: known.mark, initial: known.name, place: client.redirectHost }
	const onThisComputer = warnings.includes("localhost_redirect")
	// A metadata document is read from its own https address, so its origin is proven even when the
	// app itself runs on the person's computer, as Claude Code does.
	const claude = CLAUDE_HOSTS.some((host) => client.clientOrigin === `https://${host}`)
	if (onThisComputer && client.source === "cimd" && claude)
		return {
			name: "Claude Code",
			mark: "claudeCode",
			initial: "C",
			place: "On this computer",
			caution: STARTED_YOURSELF,
		}
	const claimed = claimedName(client.name)
	const initial = claimed.match(/[\p{L}\p{N}]/u)?.[0].toUpperCase() ?? "?"
	if (client.source === "pre_registered")
		return {
			name: claimed,
			initial,
			place: client.redirectHost,
			...(onThisComputer ? { caution: STARTED_YOURSELF } : {}),
		}
	const origin = client.clientOrigin.replace(/^https:\/\//, "")
	return {
		initial,
		place:
			client.source === "cimd" && origin !== client.redirectHost
				? `${origin}, returns to ${client.redirectHost}`
				: client.redirectHost,
		caution: `It calls itself "${claimed}". Buna doesn't know it. ${STARTED_YOURSELF}`,
	}
}
