// What every Chat surface (the room, the Ask panel, the Ask sheet, the "+" field) shares: the page's
// chat store bound to the runtime's transport, the durable thread, the rows to draw, and the acts,
// each through the runner (ask_buna, stop_reply, undo_run, accept_recommendation, new_chat).
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react"
import { useRunner } from "@/actions"
import { useBackend } from "@/backend"
import { useChatPage } from "../data"
import { type ChatRow, threadRows } from "../rows"
import type { ChatResult } from "../rules"
import { bindChatStore, type ChatStore, undoChatRun } from "../session"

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
	const rows = useMemo(
		() =>
			threadRows({
				page: data,
				live: snapshot.turns,
				undone: snapshot.undone,
				undoing: snapshot.undoing,
				...(snapshot.cutAt !== undefined ? { cutAt: snapshot.cutAt } : {}),
				now,
			}),
		[data, snapshot, now],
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

export interface ChatActs {
	send(message: string): void
	stop(): void
	undo(runId: string): void
	accept(result: ChatResult): Promise<unknown>
	retry(message: string, clientTurnId?: string): void
	newChat(): void
}

/** The thread's acts, all through the runner so the agent and the person share one path. */
export function useChatActs(store: ChatStore): ChatActs {
	const runner = useRunner()
	const run = useCallback(
		(name: string, input: unknown) => runner.run(name, input, { source: "pointer" }),
		[runner],
	)
	return useMemo(
		() => ({
			send: (message) => void run("ask_buna", { message }),
			stop: () => void run("stop_reply", {}),
			undo: (runId) => void undoChatRun(run, store, runId),
			accept: async (result) => {
				if (!result.accept) return
				await run("accept_recommendation", { recommendationId: result.accept.recommendationId })
			},
			retry: (message, clientTurnId) => {
				if (clientTurnId) store.dismiss(clientTurnId)
				void run("ask_buna", { message })
			},
			newChat: () => void run("new_chat", {}),
		}),
		[run, store],
	)
}
