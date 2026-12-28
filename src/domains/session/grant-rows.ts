// What an app may do, in a person's words, read off the scopes that Allow would grant. Never narrower
// than the grant: every capability a scope opens has to be readable here, because this list is the
// promise and Allow is the act.
import type { IconName } from "@/design-system/icons/Icon"

export interface GrantRow {
	icon: IconName
	text: string
}

type Access = "read" | "write"

/** Consent to stay signed in, which opens nothing by itself. */
const STAY_SIGNED_IN = "offline_access"

/** Every scope is `<domain>:read` or `<domain>:write`, and a write includes its own domain's read. */
export const isWrite = (scope: string) => scope.endsWith(":write")

/** The same request with looking only: what it wanted to change, it may still see. */
export function readOnly(scopes: readonly string[]): string[] {
	const reads = scopes
		.filter((scope) => scope !== STAY_SIGNED_IN)
		.map((scope) => scope.replace(/:write$/, ":read"))
	return [...new Set(reads)]
}

export const asksForNothing = (scopes: readonly string[]) =>
	scopes.every((scope) => scope === STAY_SIGNED_IN)

function join(words: string[]) {
	return words.length <= 1
		? (words[0] ?? "")
		: `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`
}

export function grantRows(scopes: readonly string[]): GrantRow[] {
	const access = new Map<string, Access>()
	for (const scope of scopes) {
		if (scope === STAY_SIGNED_IN) continue
		const domain = scope.replace(/:(read|write)$/, "")
		if (isWrite(scope) || !access.has(domain)) access.set(domain, isWrite(scope) ? "write" : "read")
	}
	const named = new Set<string>()
	const levelOf = (domain: string) => {
		named.add(domain)
		return access.get(domain)
	}

	/** One row for each level of access, so a mixed grant is never rounded up or down. */
	const group = (
		icon: IconName,
		verbs: Record<Access, string>,
		things: Array<[domain: string, name: string]>,
	): GrantRow[] => {
		const held = things.map(([domain, name]) => ({ name, level: levelOf(domain) }))
		return (["write", "read"] as const).flatMap((level) => {
			const names = held.filter((thing) => thing.level === level).map((thing) => thing.name)
			return names.length > 0 ? [{ icon, text: `${verbs[level]} your ${join(names)}` }] : []
		})
	}

	const single = (icon: IconName, domain: string, words: Record<Access, string>): GrantRow[] => {
		const level = levelOf(domain)
		return level ? [{ icon, text: words[level] }] : []
	}

	const rows = [
		...group("plan", { write: "See and change", read: "See" }, [
			["calendar", "plan"],
			["shopping", "shopping list"],
			["pantry", "pantry"],
		]),
		...group("library", { write: "Save, edit and delete", read: "See" }, [
			["recipes", "recipes"],
			["collections", "collections"],
		]),
		...single("forkKnife", "activity", {
			write: "See your household's activity, and log or remove what you cook",
			read: "See your household's activity and what you cook",
		}),
		// The notes hold the allergies, and an agent's edit to them applies at once.
		...single("household", "household", {
			write: "See who's in your household and change its settings and notes, allergies included",
			read: "See who's in your household and its settings and notes, allergies included",
		}),
		// Every member's, not only the person's own.
		...single("conversation", "conversations", {
			write: "Search your household's past chats with Buna",
			read: "Search your household's past chats with Buna",
		}),
		...single("apps", "tokens", {
			write: "See your connected apps",
			read: "See your connected apps",
		}),
	]
	// The backend can offer something this page has no words for yet. It says so by its own name
	// rather than leave it out.
	const unnamed = [...access]
		.filter(([domain]) => !named.has(domain))
		.map(([domain, level]) => ({
			icon: "unknown" as const,
			text: `${level === "write" ? "See and change" : "See"} your ${domain}`,
		}))
	return [...rows, ...unnamed]
}
