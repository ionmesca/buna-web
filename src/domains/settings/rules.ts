// Settings rules (pure: no React, no backend). Invite wording mirrors native InviteExpiry and
// HouseholdInvite.shortToken; leave and member-menu rules mirror SettingsViewModel+Household.swift
// and the backend's leaveHouseholdCore.

const HOUR_MS = 3_600_000

/** "Expired", "Expires in <1h", "Expires in 41h", "Expires in 6d" (native InviteExpiry.label). */
export function inviteExpiryLabel(expiresAt: number, now: number): string {
	const remaining = expiresAt - now
	if (remaining <= 0) return "Expired"
	const hours = Math.floor(remaining / HOUR_MS)
	if (hours < 1) return "Expires in <1h"
	if (hours < 48) return `Expires in ${hours}h`
	return `Expires in ${Math.floor(hours / 24)}d`
}

/** The last eight characters, which is how an invite row names its link ("…51820c77"). */
export function shortToken(token: string): string {
	return token.length <= 8 ? token : `…${token.slice(-8)}`
}

/** The link a person opens to join: this app's `/join` page, never heybuna.com. */
export function inviteLink(origin: string, token: string): string {
	return `${origin.replace(/\/+$/, "")}/join?token=${encodeURIComponent(token)}`
}

export interface MemberLike {
	userId: string
	role: "owner" | "member"
}

/**
 * Leave is offered to anyone but a sole owner (who makes someone else an owner first) and the last
 * person in the household (the backend refuses that and points at deleting the household).
 */
export function canLeaveHousehold(members: readonly MemberLike[], meId: string): boolean {
	const me = members.find((member) => member.userId === meId)
	if (!me || members.length <= 1) return false
	return me.role !== "owner" || members.some((m) => m.role === "owner" && m.userId !== meId)
}

export type MemberMenuItem = "make_owner" | "remove"

/** What an owner's ⋯ on a member row offers. Nobody manages themselves; members manage nobody. */
export function memberMenu(
	member: MemberLike,
	viewer: { meId: string; iAmOwner: boolean },
): MemberMenuItem[] {
	if (!viewer.iAmOwner || member.userId === viewer.meId) return []
	return member.role === "owner" ? ["remove"] : ["make_owner", "remove"]
}

const KNOWN_PLANS = new Set(["cloud_free", "cloud_plus"])
const USAGE_FIELDS = ["agentCalls", "voiceMinutes", "imports"] as const
const LIMIT_FIELDS = ["agentCallsPerPeriod", "voiceMinutesPerPeriod", "importsPerPeriod"] as const

const recordOf = (value: unknown): Record<string, unknown> | null =>
	value && typeof value === "object" && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: null

/**
 * Billing blindness (native D:2026-08-01): no plan row, walls or counters unless
 * `billing:getStatus` says billing is on, names a cloud plan, and carries usage and limits in full.
 * A self-hosted install (plan `self_host`) never shows billing.
 */
export function billingVisible(status: unknown): boolean {
	const s = recordOf(status)
	if (!s) return false
	if (s.billingEnabled !== true || !KNOWN_PLANS.has(String(s.plan))) return false
	const usage = recordOf(s.usage)
	const limits = recordOf(s.limits)
	if (!usage || !limits) return false
	return (
		USAGE_FIELDS.every((field) => typeof usage[field] === "number") &&
		LIMIT_FIELDS.every((field) => field in limits)
	)
}

/** Where an MCP client connects: the backend's site URL plus /mcp. */
export function mcpAddress(siteUrl: string): string {
	return `${siteUrl.replace(/\/+$/, "")}/mcp`
}

/** The booleans a key card reads (from `selfHost:setupStatus`). */
export interface KeyFlags {
	agentKeySet: boolean
	voiceKeySet: boolean
	emailKeySet: boolean
	webSearchKeySet: boolean
}

export interface KeyCard {
	id: "agent" | "voice" | "email" | "webSearch"
	provider: string
	/** What the key runs, one line. */
	job: string
	unlocks: string[]
	envName: string
	/** Copyable; the person pastes their key in place of the placeholder, on their own machine. */
	command: string
	getKeyAt: string
	optional: boolean
	set: boolean
	/**
	 * What the badge says about this key. "unknown" when the server cannot tell: setupStatus reports
	 * OpenRouter and OpenAI together (`agentKeySet`), so with OpenAI set this key could be either.
	 */
	state: "set" | "not-set" | "unknown"
	/** Said in place of the usual line when the key's state needs explaining. */
	line?: string
	/** More server settings the provider needs, each with why (the backend reports only the key). */
	also?: { note: string; command: string }[]
}

const card = (fields: Omit<KeyCard, "command" | "set" | "state">, set: boolean): KeyCard => ({
	...fields,
	set,
	state: set ? "set" : "not-set",
	command: `npx convex env set ${fields.envName} <your key>`,
})

/**
 * The AI and keys cards (prototype PROVIDERS copy). Status only (ADR 0011): a key is set on the
 * server or not; the browser never sees a key, a prefix or a masked value.
 */
export function keyCards(flags: KeyFlags): KeyCard[] {
	// `agentKeySet` is OpenRouter OR OpenAI: with OpenAI unset it can only be OpenRouter.
	const openRouterKnown = flags.agentKeySet && !flags.voiceKeySet
	const onOpenAi = flags.agentKeySet && flags.voiceKeySet
	return [
		{
			...card(
				{
					id: "agent",
					provider: "OpenRouter",
					job: "Runs Ask Buna, planning and recipe import.",
					unlocks: ["Ask Buna", "Planning", "Recipe import"],
					envName: "OPENROUTER_API_KEY",
					getKeyAt: "https://openrouter.ai/keys",
					optional: false,
				},
				openRouterKnown,
			),
			...(onOpenAi
				? {
						state: "unknown" as const,
						line: "Your OpenAI key is set, and the server reports the two together, so Buna can't tell whether this key is set too. To set it, run this where you deployed Buna.",
					}
				: {}),
		},
		card(
			{
				id: "voice",
				provider: "OpenAI",
				job: "Runs voice, and lets Ask Buna read photos.",
				unlocks: ["Voice", "Photos in chat"],
				envName: "OPENAI_API_KEY",
				getKeyAt: "https://platform.openai.com/api-keys",
				optional: false,
			},
			flags.voiceKeySet,
		),
		card(
			{
				id: "webSearch",
				provider: "Tavily",
				job: "Lets Buna look for recipes on the web.",
				unlocks: ["Find recipes on the web"],
				envName: "TAVILY_API_KEY",
				getKeyAt: "https://app.tavily.com",
				optional: true,
			},
			flags.webSearchKeySet,
		),
	]
}

/** The Email page's one card (Resend). Without it, invites are links people share themselves. */
export function emailCard(flags: KeyFlags): KeyCard {
	return card(
		{
			id: "email",
			provider: "Resend",
			job: "Sends invites and password resets by email.",
			unlocks: ["Email invites", "Password reset"],
			envName: "RESEND_API_KEY",
			getKeyAt: "https://resend.com/api-keys",
			optional: true,
			also: [
				{
					note: "Then the address mail comes from, on a domain you verified in Resend.",
					command: 'npx convex env set RESEND_FROM "Buna <hello@mail.example.com>"',
				},
				{
					note: "And turn sending on. Until then, Resend only delivers to its test addresses.",
					command: "npx convex env set RESEND_LIVE true",
				},
			],
		},
		flags.emailKeySet,
	)
}
