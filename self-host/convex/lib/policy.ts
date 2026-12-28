// What a self-hosted Buna answers, and to whom.

/** Rules anyone may call, signed in or not: what the sign-in, claim, invite and shared-list pages read. */
export const PUBLIC = new Set([
	"selfHost:instanceStatus",
	"selfHost:setupStatus",
	"selfHost:claimOwner",
	"selfHost:acceptInviteWithPassword",
	"signInOptions:get",
	"householdInvites:getInviteDetails",
	"shoppingLists:getByShareToken",
	"sharedShoppingList:tickItem",
	"users:getCurrentUser",
])

/**
 * What a signed-in person outside the household may still call: joining it again, and deleting their
 * account. The app asks which household is theirs, gets none, and shows its no-household screen; it
 * also asks whether this Buna has the assistant, to hide its doors.
 */
export const WITHOUT_HOUSEHOLD = new Set([
	"agent/chat:getChatStatus",
	"householdInvites:acceptInvite",
	"householdInvites:listMyInviteOffers",
	"householdMembers:getMyDefaultHousehold",
	"householdMembers:listHouseholdsForUser",
	"users:deleteAccount",
	"users:ensureMyHousehold",
])

/**
 * The public rules that find a row by a secret from a link. A stranger must bring a real secret: the
 * demo rules match on equality, so a missing token would otherwise match a row that has none.
 */
export const PUBLIC_SECRETS: Record<string, string> = {
	"householdInvites:getInviteDetails": "token",
	"shoppingLists:getByShareToken": "shareToken",
	"sharedShoppingList:tickItem": "shareToken",
	"selfHost:claimOwner": "token",
	"selfHost:acceptInviteWithPassword": "inviteToken",
}

/** False when a link rule was called without a real secret (missing, not text, or too short). */
export function bringsSecret(name: string, args: unknown): boolean {
	const key = PUBLIC_SECRETS[name]
	if (!key) return true
	const value = (args as Record<string, unknown> | null | undefined)?.[key]
	return typeof value === "string" && value.trim().length >= 16
}

/**
 * Rows a rule may only reach through the argument named for them. The demo rules patch or delete
 * whatever id they are given (they were written for one person in a browser), so without this a
 * member could pass an account's or the claim's id to, say, a recipe delete.
 */
const PROTECTED: Record<string, readonly string[]> = {
	users: ["userId", "newOwnerUserId", "promotedUserId"],
	householdMembers: [],
	households: ["householdId"],
	instanceClaim: [],
	instance: [],
	instanceEnv: [],
	signInOptions: [],
	authAccounts: [],
	fakeSession: [],
	bearerTokens: ["tokenId"],
	auditLog: [],
}

const ID = /^([a-zA-Z]+)_(?:\d+|virtual)$/

/** True when an argument names a protected row anywhere but in the argument meant for it. */
export function reachesProtectedRow(args: unknown, key = ""): boolean {
	if (typeof args === "string") {
		const table = ID.exec(args)?.[1]
		return table !== undefined && table in PROTECTED && !PROTECTED[table].includes(key)
	}
	if (Array.isArray(args)) return args.some((item) => reachesProtectedRow(item, key))
	if (args && typeof args === "object")
		return Object.entries(args).some(
			([name, value]) =>
				// A key is checked as well (delete-account's `choices` is keyed by household).
				reachesProtectedRow(name, key === "choices" ? "householdId" : "") ||
				reachesProtectedRow(value, name),
		)
	return false
}

/**
 * The assistant's work, which a self-hosted Buna does not do: chat turns, voice, and imports from links
 * and photos. Reads that only say "off" stay answered.
 */
export const REFUSED = new Set([
	"agent/chatAttachments:reserveUpload",
	"agent/live:recordVoiceExchange",
	"agent/live:reportVoiceUsage",
	"agent/live:startLiveSession",
	"agent/live:submitVoiceTurn",
	"agent/live:voiceFeed",
	"agent/live:voiceTurn",
	"agent/proposals:acceptRecommendation",
	"fake/chat:recordTurn",
	"importJobs:createJob",
	"importJobs:retryJob",
	"importJobs:saveImportedRecipe",
])

/** Rows laid over the stored ones so every "is the assistant here?" read answers no. */
export const OFF_ROWS: Record<string, Record<string, unknown>> = {
	instance: { edition: "self_host" },
	signInOptions: { google: false, apple: false, emailCode: false },
	chatStatus: {
		enabled: false,
		entitlement: { allowed: false, reason: "in_app_agent_disabled" },
	},
	agentPreflight: {
		text: { enabled: false },
		streaming: { enabled: false },
		webSearch: { configured: false },
		voice: { enabled: false, openaiConfigured: false },
	},
	billingStatus: { agentAccess: false },
	instanceEnv: {
		agentKeySet: false,
		voiceKeySet: false,
		emailKeySet: false,
		webSearchKeySet: false,
	},
}
