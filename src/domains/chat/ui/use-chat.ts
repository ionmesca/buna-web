// What every Chat surface (the room, the Ask panel, the "+" field) shares: the page's
// chat store bound to the runtime's transport, the durable thread, the rows to draw, and the acts,
// each through the runner (ask_buna, stop_reply, undo_run, accept_recommendation, new_chat).
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react"
import { type ActionResult, type Runner, useRunner } from "@/actions"
import { useBackend } from "@/backend"
import { useChatPage } from "../data"
import { sharedChatDraft } from "../draft"
import { PHOTO_GONE } from "../photo"
import { sharedPhotoTray } from "../photo-tray"
import { readStripUndone, subscribeReceipts } from "../receipt-strip"
import { type ChatRow, threadRows } from "../rows"
import type { ChatResult } from "../rules"
import { bindChatStore, type ChatStore, undoChatRun } from "../session"
import { followChatScope } from "../status"
import { asSaid } from "../timeline"

/** The page's store, bound to the runtime's transport (also what ask_buna reaches). */
export function useChatStore(): ChatStore {
	const { chat, clock } = useBackend()
	return useMemo(() => bindChatStore(chat, () => clock.now()), [chat, clock])
}

/** "Now", refreshed each minute, so the fresh-start footer appears when a sitting goes quiet. */
function useMinute(): number {
	const { clock } = useBackend()
	const [now, setNow] = useState(() => clock.now())
	useEffect(() => {
		let cancel = () => {}
		const tick = () => {
			setNow(clock.now())
			cancel = clock.after(60_000, tick)
		}
		cancel = clock.after(60_000, tick)
		return () => cancel()
	}, [clock])
	return now
}

export interface ChatThread {
	store: ChatStore
	rows: ChatRow[]
	/** The durable page is still loading (the thread shows nothing yet, not the empty room). */
	loading: boolean
	/** Couldn't read the thread; `retry` asks again. */
	error?: { message: string; retry(): void }
	/** A typed turn is streaming (Stop shows in the composer). */
	streaming: boolean
}

export function useChatThread(): ChatThread {
	const store = useChatStore()
	const snapshot = useSyncExternalStore(store.subscribe, store.read, store.read)
	const page = useChatPage()
	const now = useMinute()
	const data = page.status === "ready" ? page.data : null
	// A queued turn's reply arrives only as a saved row; once it has, the turn is no longer waiting
	// (or a New chat would keep it and show it waiting again). Either may come first, so this runs
	// when the rows change and when the live turns do.
	// biome-ignore lint/correctness/useExhaustiveDependencies: a turn turning queued is a reason to look again
	useEffect(() => {
		if (!data) return
		const answered = data.messages.flatMap((m) =>
			m.role === "assistant" && m.runId ? [m.runId] : [],
		)
		store.settle(new Set(answered))
		// A saved question proves Buna took it, even when the stream's word was lost: its photo
		// leaves the strip.
		sharedPhotoTray().admitted(
			data.messages.flatMap((m) => (m.role === "user" && m.clientTurnId ? [m.clientTurnId] : [])),
		)
	}, [data, store, snapshot.turns])
	const stripUndone = useSyncExternalStore(subscribeReceipts, readStripUndone, readStripUndone)
	const rows = useMemo(
		() =>
			threadRows({
				page: data && { ...data, messages: asSaid(data.messages) },
				live: snapshot.turns,
				undone: stripUndone.size ? new Set([...snapshot.undone, ...stripUndone]) : snapshot.undone,
				undoing: snapshot.undoing,
				...(snapshot.cutAt !== undefined ? { cutAt: snapshot.cutAt } : {}),
				now,
			}),
		[data, snapshot, stripUndone, now],
	)
	return {
		store,
		rows,
		loading: page.status === "loading",
		...(page.status === "error"
			? { error: { message: page.error.message, retry: page.retry } }
			: {}),
		streaming: snapshot.turns.some((t) => t.phase === "sending" || t.phase === "running"),
	}
}

/** Whether a send's words reached the thread: sent, or a live turn that shows its own failure. */
export function reached(store: ChatStore, result: { ok: boolean; operationId: string }): boolean {
	return result.ok || store.read().turns.some((turn) => turn.clientTurnId === result.operationId)
}

/**
 * Runs an action for Chat, tied to Chat's scope: if Chat moves to someone else or another household
 * before the run is sent (its code may still be loading on a first send), it is cancelled and
 * nothing leaves. Once it has resolved, the tie lets go.
 */
export async function runForChat(
	runner: Runner,
	name: string,
	input: unknown,
	options: Parameters<Runner["run"]>[2],
): Promise<ActionResult> {
	const tie = new AbortController()
	const untie = followChatScope((_next, carried) => {
		if (!carried) tie.abort()
	})
	try {
		return await runner.run(name, input, { ...options, signal: tie.signal })
	} finally {
		untie()
	}
}

export interface ChatActs {
	/** True once the words are in the thread (sent, or failed there with a retry). */
	send(message: string, photoId?: string): Promise<boolean>
	stop(): void
	undo(runId: string): void
	/** Resolves false when it did not go through. */
	accept(result: ChatResult): Promise<boolean>
	/**
	 * Sends the words again; `resend` reuses the turn id, when the first try's fate is unknown.
	 * `photo`: the turn carried the staged photo, so it goes again as the same request with it.
	 */
	retry(message: string, clientTurnId?: string, resend?: boolean, photo?: boolean): void
	newChat(): void
}

/** A photo turn's Retry: the same request with the same photo, or a word to choose it again. */
function retryPhoto(
	run: (name: string, input: unknown, operationId?: string) => Promise<ActionResult>,
	message: string,
	clientTurnId: string | undefined,
) {
	const tray = sharedPhotoTray()
	const { photo, envelope } = tray.read()
	if (photo && clientTurnId && envelope?.clientTurnId === clientTurnId)
		return void run("ask_buna", { message, photo: photo.id }, clientTurnId)
	const draft = sharedChatDraft()
	if (draft.get() === "") draft.set(message)
	tray.note(PHOTO_GONE)
}

/**
 * The thread's acts, all through the runner so the agent and the person share one path. Chat shows
 * what they did (a card says it's on the plan, a group says Undone), so their successes say
 * nothing more while Chat is open.
 */
export function useChatActs(store: ChatStore): ChatActs {
	const runner = useRunner()
	const run = useCallback(
		(name: string, input: unknown, operationId?: string) =>
			runForChat(runner, name, input, {
				source: "pointer",
				shownIn: "chat",
				...(operationId ? { operationId } : {}),
			}),
		[runner],
	)
	return useMemo(
		() => ({
			send: async (message, photoId) => {
				if (!photoId) return reached(store, await run("ask_buna", { message }))
				// The same words with the same photo are the same request: same turn id, same slot.
				const held = sharedPhotoTray().read().envelope
				const again =
					held?.photoId === photoId && held.message === message ? held.clientTurnId : undefined
				return reached(store, await run("ask_buna", { message, photo: photoId }, again))
			},
			stop: () => void run("stop_reply", {}),
			undo: (runId) => void undoChatRun(run, store, runId),
			accept: async (result) => {
				if (!result.accept) return false
				const { recommendationId } = result.accept
				return (await run("accept_recommendation", { recommendationId })).ok
			},
			retry: (message, clientTurnId, resend, photo) => {
				if (photo) return retryPhoto(run, message, clientTurnId)
				if (clientTurnId) store.dismiss(clientTurnId)
				void run("ask_buna", { message }, resend ? clientTurnId : undefined)
			},
			newChat: () => void run("new_chat", {}),
		}),
		[run, store],
	)
}
