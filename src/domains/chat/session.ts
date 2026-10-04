// The live side of Chat, one per page: the turns streaming now, Stop, which runs this page undid,
// and the New chat cut. Framework-free (React reads it through useSyncExternalStore in ui/), shared
// by the Chat room, the Ask panel and the "+" field, so a turn keeps streaming while the person
// moves between them. Durable truth stays in agent/chat:listMessages; this only fills the gap
// until it lands (rows.ts).
//
// The ask_buna handler reaches the store through `boundChatStore()`, because the action context
// carries no chat transport yet (docs/decisions/2026-10-04-s8-chat-transport-in-actions.md).
import { type ChatTransport, type ChatTurnEnd, ERROR_COPY } from "@/backend"
import {
	applyEvent,
	endTurn,
	isActive,
	isStreaming,
	type LiveTurn,
	startTurn,
	stopTurn,
} from "./machine"

/** What `send` resolves with once the backend took the turn, or refused it. */
export type SendAnswer =
	| { admitted: true; runId: string; queued: boolean; duplicate: boolean }
	| { admitted: false; code: string; message: string; outcome: "not_sent" | "rejected" | "unknown" }

export interface ChatSnapshot {
	turns: readonly LiveTurn[]
	undone: ReadonlySet<string>
	undoing: ReadonlySet<string>
	cutAt?: number
}

export interface ChatStore {
	read(): ChatSnapshot
	subscribe(listener: () => void): () => void
	send(message: string, clientTurnId: string, signal?: AbortSignal): Promise<SendAnswer>
	/** Lets go of the streaming typed turn. False when nothing was streaming. */
	stop(): boolean
	/** Drops a turn the page no longer needs (a failed one being retried). */
	dismiss(clientTurnId: string): void
	undoStarted(runId: string): void
	undoEnded(runId: string, undone: boolean): void
	/** New chat: the room hides everything up to now. */
	cut(at: number): void
	/** Saved replies landed for these runs: a queued or repeated turn waiting on one is done. */
	settle(answeredRuns: ReadonlySet<string>): void
}

const CUT_KEY = "buna.chat.cutAt"

function readCut(): number | undefined {
	try {
		const value = Number(globalThis.localStorage?.getItem(CUT_KEY))
		return Number.isFinite(value) && value > 0 ? value : undefined
	} catch {
		return undefined
	}
}

function writeCut(at: number) {
	try {
		globalThis.localStorage?.setItem(CUT_KEY, String(at))
	} catch {
		// Storage blocked: the cut lasts for this page only.
	}
}

const answerOf = (turn: LiveTurn): SendAnswer | undefined => {
	if (
		turn.runId &&
		(turn.phase === "running" || turn.phase === "queued" || turn.phase === "duplicate")
	)
		return {
			admitted: true,
			runId: turn.runId,
			queued: turn.phase === "queued",
			duplicate: turn.phase === "duplicate",
		}
	return undefined
}

function refusal(turn: LiveTurn, end: ChatTurnEnd): SendAnswer {
	if (end.status === "failed") {
		const message = turn.failure?.message ?? end.message
		return { admitted: false, code: turn.failure?.code ?? end.code, message, outcome: end.outcome }
	}
	if (end.status === "aborted")
		return {
			admitted: false,
			code: "cancelled",
			message: "Nothing was sent.",
			outcome: end.sent ? "unknown" : "not_sent",
		}
	if (!turn.failure)
		return { admitted: true, runId: turn.runId ?? "", queued: false, duplicate: false }
	const { code, message, admitted } = turn.failure
	return { admitted: false, code, message, outcome: admitted ? "unknown" : "rejected" }
}

const LOST: ChatTurnEnd = {
	status: "failed",
	code: "connection_lost",
	message: ERROR_COPY.unknown,
	outcome: "unknown",
}

interface TurnHooks {
	change(edit: (turn: LiveTurn) => LiveTurn): void
	current(): LiveTurn | undefined
	closed(): void
}

/** Streams one turn into the store; resolves at admission, or at the end when never admitted. */
function streamTurn(
	transport: ChatTransport,
	request: { message: string; clientTurnId: string },
	signal: AbortSignal,
	hooks: TurnHooks,
): Promise<SendAnswer> {
	return new Promise<SendAnswer>((resolve) => {
		let answered = false
		const answer = (value: SendAnswer) => {
			if (answered) return
			answered = true
			resolve(value)
		}
		transport
			.send(request, {
				signal,
				onEvent(event) {
					hooks.change((turn) => applyEvent(turn, event))
					const turn = hooks.current()
					const admitted = turn && answerOf(turn)
					if (admitted) answer(admitted)
				},
			})
			.catch(() => LOST)
			.then((end) => {
				hooks.closed()
				const before = hooks.current()
				hooks.change((turn) => endTurn(turn, end))
				if (before) answer(refusal(before, end))
			})
	})
}

export function createChatStore(transport: ChatTransport, now: () => number = Date.now): ChatStore {
	let snapshot: ChatSnapshot = {
		turns: [],
		undone: new Set(),
		undoing: new Set(),
		cutAt: readCut(),
	}
	const listeners = new Set<() => void>()
	const controllers = new Map<string, AbortController>()
	const commit = (next: Partial<ChatSnapshot>) => {
		snapshot = { ...snapshot, ...next }
		for (const listener of [...listeners]) listener()
	}
	const update = (clientTurnId: string, change: (turn: LiveTurn) => LiveTurn) =>
		commit({
			turns: snapshot.turns.map((t) => (t.clientTurnId === clientTurnId ? change(t) : t)),
		})
	const find = (clientTurnId: string) => snapshot.turns.find((t) => t.clientTurnId === clientTurnId)

	return {
		read: () => snapshot,
		subscribe(listener) {
			listeners.add(listener)
			return () => listeners.delete(listener)
		},
		send(message, clientTurnId, signal) {
			const controller = new AbortController()
			signal?.addEventListener("abort", () => controller.abort(), { once: true })
			controllers.set(clientTurnId, controller)
			const others = snapshot.turns.filter((t) => t.clientTurnId !== clientTurnId)
			commit({ turns: [...others, startTurn(message, clientTurnId, now())] })
			return streamTurn(transport, { message, clientTurnId }, controller.signal, {
				change: (edit) => update(clientTurnId, edit),
				current: () => find(clientTurnId),
				closed: () => controllers.delete(clientTurnId),
			})
		},
		stop() {
			const turn = snapshot.turns.find(isStreaming)
			if (!turn) return false
			controllers.get(turn.clientTurnId)?.abort()
			update(turn.clientTurnId, stopTurn)
			return true
		},
		dismiss(clientTurnId) {
			commit({ turns: snapshot.turns.filter((t) => t.clientTurnId !== clientTurnId) })
		},
		undoStarted(runId) {
			commit({ undoing: new Set([...snapshot.undoing, runId]) })
		},
		undoEnded(runId, undone) {
			const undoing = new Set(snapshot.undoing)
			undoing.delete(runId)
			commit({ undoing, undone: undone ? new Set([...snapshot.undone, runId]) : snapshot.undone })
		},
		cut(at) {
			writeCut(at)
			commit({ cutAt: at, turns: snapshot.turns.filter(isActive) })
		},
		settle(answeredRuns) {
			const waiting = (t: LiveTurn) =>
				(t.phase === "queued" || t.phase === "duplicate") && !!t.runId && answeredRuns.has(t.runId)
			if (!snapshot.turns.some(waiting)) return
			commit({
				turns: snapshot.turns.map((t) => (waiting(t) ? { ...t, phase: "finished" as const } : t)),
			})
		},
	}
}

const stores = new WeakMap<ChatTransport, ChatStore>()
let bound: ChatStore | undefined

/** The page's store for a transport, made once; also the one the ask_buna handler reaches. */
export function bindChatStore(transport: ChatTransport, now?: () => number): ChatStore {
	let store = stores.get(transport)
	if (!store) {
		store = createChatStore(transport, now)
		stores.set(transport, store)
	}
	bound = store
	return store
}

/** The store the page bound, if Chat, Ask or the "+" field has mounted. */
export function boundChatStore(): ChatStore | undefined {
	return bound
}

/** Runs a group's one Undo through the runner and records the run as undone on this page. */
export async function undoChatRun(
	run: (name: string, input: unknown) => Promise<{ ok: boolean; code?: string }>,
	store: ChatStore,
	runId: string,
): Promise<{ ok: boolean; code?: string }> {
	store.undoStarted(runId)
	const result = await run("undo_run", { runId })
	// "Nothing left to undo" means it is already undone (here, on another device, or by Buna).
	store.undoEnded(runId, result.ok || result.code === "nothing_to_undo")
	return result
}
