// Chat's live status, which loads with the interface, not the lazy Chat chunk (scripts/check-dist.ts
// lets a room's status.ts do that):
//   - whose Chat this is: one person in one household. The live turns, the draft, the New chat cut
//     and an opened receipt belong to that scope; a sign-out, another person or a household switch
//     drops them (docs/decisions/2026-10-04-s8-chat-scope.md).
//   - the receipt a person just opened from Chat, handed to the room it landed in (native
//     ShellCoordinator.receiptStrip). Plan and Shopping show it as a ReceiptStrip, the first row of
//     their list, with Undo while the run can be reversed. It lasts until it is dismissed, undone,
//     replaced by a newer receipt, or its room is left.
import { useEffect, useLayoutEffect, useState, useSyncExternalStore } from "react"
import { type ActionHandler, useRunner } from "@/actions"
import { type AuthPort, api, querySpec, useBackend, useBackendQuery, useSession } from "@/backend"
import { currentUserSchema } from "@/backend/schemas/session"
import { useHousehold } from "@/domains/household"
import { useVoiceStatus } from "@/domains/voice"

/** One person in one household, or no one (signed out). */
export type ChatScope = { user: string; household: string } | null

/** Where Chat keeps a scope's draft between page loads (`buna.chat.draft:<user>:<household>`). */
export const DRAFT_KEY = "buna.chat.draft"
/** Where Chat keeps a scope's New chat cut. */
export const CUT_KEY = "buna.chat.cutAt"

/** Unknown until the page learns who is signed in; null once no one is. */
let scope: ChatScope | undefined
const followers = new Set<(next: ChatScope) => void>()

/** The scope Chat is in now; undefined while the page doesn't know yet. */
export const currentChatScope = (): ChatScope | undefined => scope

/** A key under `base` for one scope; null when there is no one to keep it for. */
export function scopedKey(base: string, at: ChatScope | undefined): string | null {
	return at ? `${base}:${at.user}:${at.household}` : null
}

/**
 * Notes Chat's scope now. The check it returns says whether Chat is still there: an answer that
 * lands after a sign-out or a household switch (a refused send, a call's words, an Undo, New chat)
 * must not touch the next scope.
 */
export function captureChatScope(): () => boolean {
	const at = scope
	return () => scope === at
}

/** The scope a live voice call began in, or null while no call is up. */
let call: { at: ChatScope | undefined } | null = null

type VoiceState = ReturnType<typeof useVoiceStatus>["state"]

/**
 * The keeper's note of voice's state. A call is up while it connects, talks or ends; a failed or
 * unavailable call is over (its words came back before it said so), so a retry begins afresh.
 */
export function noteVoiceCall(state: VoiceState): void {
	if (state !== "connecting" && state !== "live" && state !== "ending") call = null
	else call ??= { at: scope }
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
 * Whether words a call heard belong in Chat now: the call began in this scope (or before the page
 * knew who was here). A call outlives a household switch; its words stay behind with it.
 */
export const callBeganHere = (): boolean => !call || call.at === undefined || call.at === scope

/** What a scope change must reset (the live store, the draft); returns the way to stop. */
export function followChatScope(follower: (next: ChatScope) => void): () => void {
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

/**
 * Moves Chat to `next`. Anything another scope left (a live turn, a draft, an open receipt, what a
 * strip undid) is dropped before it can show; only `next`'s own stored draft and cut are read.
 */
export function enterChatScope(next: ChatScope): void {
	if (same(scope, next)) return
	scope = next
	forgetReceipts()
	dropStoredDrafts(scopedKey(DRAFT_KEY, next))
	for (const follow of [...followers]) follow(next)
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
		const user = session.status === "signedIn" ? session.user.id : null
		if (scope && scope.user !== user) enterChatScope(null)
	})
}

const meSpec = querySpec(api.users.getCurrentUser, {}, (raw) => currentUserSchema.parse(raw))

/**
 * Keeps Chat in the signed-in person's current household (the shell renders it once inside the
 * session gate). While the session or the household is still loading, Chat stays where it was.
 * "No household" counts only once the backend names the person, the session gate's rule
 * (session/rules.ts membershipFrom): for a moment after sign-in it answers none before it knows
 * who asks, and that must not erase anything. A confirmed none (the last household left or removed
 * while Settings stays open) drops Chat like a sign-out does.
 */
export function useChatScopeKeeper(): void {
	const { auth } = useBackend()
	const session = useSession()
	const household = useHousehold()
	useLayoutEffect(() => dropOnSignOut(auth), [auth])
	const voice = useVoiceStatus().state
	useLayoutEffect(() => noteVoiceCall(voice), [voice])
	const user = session.status === "signedIn" ? session.user.id : null
	const me = useBackendQuery(user ? meSpec : "skip")
	const named = me.status === "ready" && me.data !== null
	// The household's id; null once there is confirmed to be none; undefined while not known.
	const householdId =
		household.status !== "ready" ? undefined : (household.data?.id ?? (named ? null : undefined))
	useLayoutEffect(() => {
		if (session.status === "loading") return
		if (!user) return enterChatScope(null)
		if (householdId === undefined) return
		enterChatScope(householdId ? { user, household: householdId } : null)
	}, [session.status, user, householdId])
}

export type ReceiptRoom = "plan" | "shopping"

export interface OpenedReceipt {
	/** The run id, or the change id when the change has no run (native ReceiptStripModel.id). */
	id: string
	/** One line: "Fri dinner · Lentil curry", "Added Lemon" (receipts.ts chipSummary). */
	summary: string
	/** Empty when the change can't be undone. */
	runId: string
	room: ReceiptRoom
}

let opened: OpenedReceipt | null = null
/** Runs undone from a strip, so Chat shows them Undone too (its own Undo state is per page). */
let undoneFromStrip: ReadonlySet<string> = new Set()
const listeners = new Set<() => void>()
const mounted: Record<ReceiptRoom, number> = { plan: 0, shopping: 0 }

/** Hands a tapped receipt to its room, replacing any earlier one; null clears it. */
export function openReceipt(receipt: OpenedReceipt | null): void {
	opened = receipt
	for (const listener of listeners) listener()
}

/** Drops the open strip and what strips undid (a new world in tests; a different person). */
export function forgetReceipts(): void {
	undoneFromStrip = new Set()
	openReceipt(null)
}

/** Chat reads the runs a strip undid, alongside its own. */
export const readStripUndone = (): ReadonlySet<string> => undoneFromStrip

export function subscribeReceipts(listener: () => void) {
	listeners.add(listener)
	return () => {
		listeners.delete(listener)
	}
}

/** Leaving the room clears its strip. Deferred, so a remount (React's strict mode) keeps it. */
function stayWhileMounted(room: ReceiptRoom) {
	mounted[room] += 1
	return () => {
		mounted[room] -= 1
		queueMicrotask(() => {
			if (mounted[room] === 0 && opened?.room === room) openReceipt(null)
		})
	}
}

export interface ReceiptStripState {
	/** Key the strip on it, so a newer receipt enters again. */
	id: string
	summary: string
	/** Present only when the change can be undone. */
	onUndo?: () => void
	undoing: boolean
	onDismiss(): void
}

/** The strip `room` shows as the first row of its list, or null. */
export function useReceiptStrip(room: ReceiptRoom): ReceiptStripState | null {
	const receipt = useSyncExternalStore(
		subscribeReceipts,
		() => opened,
		() => null,
	)
	const runner = useRunner()
	const [undoing, setUndoing] = useState(false)
	useEffect(() => stayWhileMounted(room), [room])
	if (!receipt || receipt.room !== room) return null
	const dismiss = () => {
		if (opened === receipt) openReceipt(null)
	}
	const undo = async () => {
		setUndoing(true)
		const stillHere = captureChatScope()
		const result = await runner.run("undo_run", { runId: receipt.runId }, { source: "pointer" })
		setUndoing(false)
		// A failure keeps the strip; the acknowledgement says what went wrong.
		if (!result.ok || !stillHere()) return
		undoneFromStrip = new Set([...undoneFromStrip, receipt.runId])
		if (opened === receipt) openReceipt(null)
		else for (const listener of listeners) listener()
	}
	return {
		id: receipt.id,
		summary: receipt.summary,
		undoing,
		onDismiss: dismiss,
		onUndo: receipt.runId ? () => void undo() : undefined,
	}
}
