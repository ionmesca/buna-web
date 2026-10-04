// Chat's live status, which loads with the interface, not the lazy Chat chunk (scripts/check-dist.ts
// lets a room's status.ts do that): whose Chat this is, one person in one household. The live
// turns, the draft, the New chat cut and an opened receipt belong to that scope; a sign-out,
// another person or a household switch drops them (docs/decisions/2026-10-04-s8-chat-scope.md).
// It is in the first load (the shell's ChatScope slot), so it stays small: what follows the scope
// (session.ts, draft.ts, receipt-strip.ts) loads with Chat, Plan or Shopping and follows it from there.
import { useLayoutEffect } from "react"
import type { ActionHandler } from "@/actions"
import { type AuthPort, api, querySpec, useBackend, useBackendQuery, useSession } from "@/backend"
import { useHousehold } from "@/domains/household"
import { useVoiceStatus } from "@/domains/voice"

/** One person in one household, or no one (signed out). */
export type ChatScope = { user: string; household: string } | null

/** Where Chat keeps a scope's draft between page loads (`buna.chat.draft:<user>:<household>`). */
export const DRAFT_KEY = "buna.chat.draft"
/** Where Chat keeps a scope's New chat cut. */
export const CUT_KEY = "buna.chat.cutAt"

/** Unknown until the page learns who is signed in and where; null while no one is, or nowhere. */
let scope: ChatScope | undefined
/**
 * The signed-in person as far as the page knows (null: no one), known before their household is.
 * What Chat holds while no household is known is theirs.
 */
let holder: string | null | undefined
/** Moves on each time Chat drops what it holds; a check taken before then no longer holds. */
let era = 0

/** A scope change to follow. `carried`: the same person just learned where they are, so what Chat
 *  held is theirs and stays; otherwise it all goes. */
export type ScopeFollower = (next: ChatScope, carried: boolean) => void
const followers = new Set<ScopeFollower>()

/** The scope Chat is in now; undefined while the page doesn't know yet. */
export const currentChatScope = (): ChatScope | undefined => scope

/** A key under `base` for one scope; null when there is no one to keep it for. */
export function scopedKey(base: string, at: ChatScope | undefined): string | null {
	return at ? `${base}:${at.user}:${at.household}` : null
}

/**
 * Notes where Chat is now. The check it returns says whether Chat still holds the same things: an
 * answer that lands after a sign-out, another person or a household switch (a refused send, a
 * call's words, an Undo, New chat) must not touch what came next.
 */
export function captureChatScope(): () => boolean {
	const at = era
	return () => era === at
}

/** Whether a typed reply is streaming now. Chat's live store (session.ts) answers once it loads;
 *  until then nothing can be. Stop the reply is offered only while this holds. */
let streaming: () => boolean = () => false
export const replyStreaming = (): boolean => streaming()
export function answerReplyStreaming(probe: () => boolean): void {
	streaming = probe
}

/** When a live voice call began, or null while no call is up. */
let call: { era: number } | null = null

type VoiceState = ReturnType<typeof useVoiceStatus>["state"]

/**
 * The keeper's note of voice's state. A call is up while it connects, talks or ends; a failed or
 * unavailable call is over (its words came back before it said so), so a retry begins afresh.
 */
export function noteVoiceCall(state: VoiceState): void {
	if (state !== "connecting" && state !== "live" && state !== "ending") call = null
	else call ??= { era }
}

/**
 * A Chat action's code, held to the scope its run began in. A first use waits for that code; a run
 * that finds Chat moved to someone else or another household by then sends nothing, whoever asked
 * (Chat, the palette, an agent).
 */
export function inChatScope<I>(
	load: () => Promise<{ default: ActionHandler<I> }>,
): () => Promise<{ default: ActionHandler<I> }> {
	return async () => {
		const stillHere = captureChatScope()
		const { default: handler } = await load()
		const left = { ok: false, code: "cancelled", message: "Nothing was sent." } as const
		return {
			default: {
				run: (ctx, input) => (stillHere() ? handler.run(ctx, input) : Promise.resolve(left)),
			},
		}
	}
}

/**
 * Whether words a call heard belong in Chat now: the call began with what Chat holds now (the same
 * person, here, or before they knew where). Words of a call begun before a drop stay behind.
 */
export const callBeganHere = (): boolean => !call || call.era === era

/** What a scope change must reset (the live store, the draft); returns the way to stop. */
export function followChatScope(follower: ScopeFollower): () => void {
	followers.add(follower)
	return () => {
		followers.delete(follower)
	}
}

/** Drops every stored draft but `keep`'s, and the unscoped keys an earlier build wrote. */
function dropStoredDrafts(keep: string | null) {
	try {
		const storage = globalThis.localStorage
		if (!storage) return
		const doomed: string[] = []
		for (let i = 0; i < storage.length; i += 1) {
			const key = storage.key(i)
			if (!key || key === keep) continue
			if (key === DRAFT_KEY || key === CUT_KEY || key.startsWith(`${DRAFT_KEY}:`)) doomed.push(key)
		}
		for (const key of doomed) storage.removeItem(key)
	} catch {
		// Storage blocked: nothing was kept there.
	}
}

const same = (a: ChatScope | undefined, b: ChatScope) =>
	a === b || (!!a && !!b && a.user === b.user && a.household === b.household)

function settle(next: ChatScope, carried: boolean) {
	scope = next
	if (!carried) era += 1
	dropStoredDrafts(scopedKey(DRAFT_KEY, next))
	for (const follow of [...followers]) follow(next, carried)
}

/**
 * Moves Chat to `next`. Anything another scope left (a live turn, a draft, an open receipt, what a
 * strip undid) is dropped before it can show; only `next`'s own stored draft and cut are read. What
 * the holder had before any household was known (or while there was none) stays theirs.
 */
export function enterChatScope(next: ChatScope): void {
	if (same(scope, next)) return
	settle(next, !scope && next !== null && next.user === holder)
}

/**
 * The person signed in now, as the page learns it (null: no one). Another person, or no one, drops
 * everything Chat holds, whether or not a household was ever confirmed (a restored session can
 * sign out before its household lookup answers).
 */
function notePerson(user: string | null) {
	if (holder === user) return
	const knew = holder !== undefined
	holder = user
	if (knew) settle(null, false)
}

const watched = new WeakSet<AuthPort>()

/**
 * Sign-out drops Chat at once, even though the signed-in frame (and the keeper in it) is gone by
 * then: the listener stays for the page.
 */
function dropOnSignOut(auth: AuthPort) {
	if (watched.has(auth)) return
	watched.add(auth)
	auth.subscribe(() => {
		const session = auth.getSnapshot()
		if (session.status === "loading") return
		notePerson(session.status === "signedIn" ? session.user.id : null)
	})
}

/** Whether the backend names the person yet; only that is read, so no user schema loads up front. */
const namedSpec = querySpec(
	api.users.getCurrentUser,
	{},
	(raw) => raw !== null && raw !== undefined,
)

/**
 * The shell's ChatScope slot (the index re-exports it under that name; src/app/slots.ts fills it):
 * keeps Chat in the signed-in person's current household, rendered once inside the session gate,
 * drawing nothing. While the session or the household is still loading, Chat stays where it was.
 * "No household" counts only once the backend names the person, the session gate's rule
 * (session/rules.ts membershipFrom): for a moment after sign-in it answers none before it knows
 * who asks, and that must not erase anything. A confirmed none (the last household left or removed
 * while Settings stays open) drops Chat like a sign-out does.
 */
export function ChatScopeKeeper(): null {
	const { auth } = useBackend()
	const session = useSession()
	const household = useHousehold()
	useLayoutEffect(() => dropOnSignOut(auth), [auth])
	const voice = useVoiceStatus().state
	useLayoutEffect(() => noteVoiceCall(voice), [voice])
	const user = session.status === "signedIn" ? session.user.id : null
	const me = useBackendQuery(user ? namedSpec : "skip")
	const named = me.status === "ready" && me.data
	// The household's id; null once there is confirmed to be none; undefined while not known.
	const householdId =
		household.status !== "ready" ? undefined : (household.data?.id ?? (named ? null : undefined))
	useLayoutEffect(() => {
		if (session.status === "loading") return
		notePerson(user)
		if (!user) return enterChatScope(null)
		if (householdId === undefined) return
		enterChatScope(householdId ? { user, household: householdId } : null)
	}, [session.status, user, householdId])
	return null
}
