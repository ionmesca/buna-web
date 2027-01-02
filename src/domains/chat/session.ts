// The live side of Chat, one per page: the turns streaming now, Stop, which runs this page undid,
// and the New chat cut. Framework-free (React reads it through useSyncExternalStore in ui/), shared
// by the Chat room, the Ask panel and the "+" field, so a turn keeps streaming while the person
// moves between them. Durable truth stays in agent/chat:listMessages; this only fills the gap
// until it lands (rows.ts).
//
// The ask_buna handler reaches the store through `boundChatStore()`, because the action context
// carries no chat transport yet (docs/decisions/2026-10-04-s8-chat-transport-in-actions.md).
// Everything here is one person's in one household (status.ts ChatScope): when that changes, the
// bound store lets go of its streams and starts empty.
import type { ChatTransport, ChatTurnRequest } from "@/backend"
import type { ChatAbout } from "./about"
import {
	endTurn,
	isActive,
	isStreaming,
	type LiveTurn,
	photoNotSent,
	startTurn,
	stopTurn,
} from "./machine"
import type { StagedPhoto, TurnPhoto } from "./photo"
import { beginPhoto, sendPhoto, settlePhoto } from "./photo-send"
import { type PhotoEnvelope, type PhotoTray, sharedPhotoTray } from "./photo-tray"
import {
	answerReplyStreaming,
	type ChatScope,
	CUT_KEY,
	currentChatScope,
	followChatScope,
	scopedKey,
} from "./status"
import { NOT_SENT, type SendAnswer, streamTurn, type TurnHooks } from "./turn-stream"

export type { SendAnswer }

export interface ChatSnapshot {
	turns: readonly LiveTurn[]
	undone: ReadonlySet<string>
	undoing: ReadonlySet<string>
	cutAt?: number
}

/** What goes with the words. */
export interface SendWith {
	/** The staged photo: it goes up first and the turn carries it (photo-send.ts). */
	photoId?: string
	/** Where in Cook they were asked. */
	about?: ChatAbout
}

export interface ChatStore {
	read(): ChatSnapshot
	subscribe(listener: () => void): () => void
	send(
		message: string,
		clientTurnId: string,
		signal?: AbortSignal,
		withIt?: SendWith,
	): Promise<SendAnswer>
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
	/**
	 * Follows Chat to `next` (another person, another household, no one): every stream is let go
	 * and the live turns and Undo state are dropped; `next`'s own New chat cut is read. `carried`:
	 * the same person just learned where they are, so the turns stay.
	 */
	rescope(next: ChatScope, carried: boolean): void
}

/** The scope's New chat cut, kept on this device. */
function readCut(scope: ChatScope | undefined): number | undefined {
	const key = scopedKey(CUT_KEY, scope)
	if (!key) return undefined
	try {
		const value = Number(globalThis.localStorage?.getItem(key))
		return Number.isFinite(value) && value > 0 ? value : undefined
	} catch {
		return undefined
	}
}

function writeCut(scope: ChatScope | undefined, at: number) {
	const key = scopedKey(CUT_KEY, scope)
	if (!key) return
	try {
		globalThis.localStorage?.setItem(key, String(at))
	} catch {
		// Storage blocked: the cut lasts for this page only.
	}
}

/** Nothing live yet, under `scope`'s New chat cut. */
const emptySnapshot = (scope: ChatScope | undefined): ChatSnapshot => ({
	turns: [],
	undone: new Set(),
	undoing: new Set(),
	cutAt: readCut(scope),
})

/** What a send needs from the store it runs in. */
interface Live {
	transport: ChatTransport
	tray: PhotoTray
	controllers: Map<string, AbortController>
	update(clientTurnId: string, change: (turn: LiveTurn) => LiveTurn): void
	find(clientTurnId: string): LiveTurn | undefined
	/** Shows the turn live, in place of an earlier try of the same one. */
	start(turn: Parameters<typeof startTurn>[0]): void
}

function sendTurn(
	live: Live,
	request: { message: string; clientTurnId: string; signal?: AbortSignal } & SendWith,
): Promise<SendAnswer> {
	const { message, clientTurnId, signal, photoId, about } = request
	// Cancelled before it left (Chat moved on while the action loaded): nothing is sent.
	if (signal?.aborted) return Promise.resolve(NOT_SENT)
	const withPhoto =
		photoId === undefined ? undefined : beginPhoto(live.tray, photoId, message, clientTurnId)
	if (withPhoto && "refused" in withPhoto)
		return Promise.resolve({ admitted: false, ...withPhoto.refused, outcome: "not_sent" })
	const controller = new AbortController()
	signal?.addEventListener("abort", () => controller.abort(), { once: true })
	live.controllers.set(clientTurnId, controller)
	const staged = withPhoto?.photo
	const photo: TurnPhoto | undefined = staged && {
		kind: "local",
		url: staged.preview,
		...(staged.name ? { name: staged.name } : {}),
	}
	const turn = { message, clientTurnId, ...(about ? { about } : {}) }
	live.start({ ...turn, ...(photo ? { photo } : {}) })
	const hooks: TurnHooks = {
		change: (edit) => live.update(clientTurnId, edit),
		current: () => live.find(clientTurnId),
		closed: () => live.controllers.delete(clientTurnId),
	}
	if (!withPhoto) return streamTurn(live.transport, turn, controller.signal, hooks)
	return sendWithPhoto(live, turn, withPhoto, controller, hooks)
}

/** The photo goes up first; the turn then names its slot (photo-send.ts). */
async function sendWithPhoto(
	live: Live,
	request: ChatTurnRequest,
	{ photo, envelope }: { photo: StagedPhoto; envelope: PhotoEnvelope },
	controller: AbortController,
	hooks: TurnHooks,
): Promise<SendAnswer> {
	const { clientTurnId } = request
	const sent = await sendPhoto(live.transport.photos, live.tray, photo, envelope, controller.signal)
	if (!sent.ok) {
		live.controllers.delete(clientTurnId)
		if (controller.signal.aborted) {
			live.update(clientTurnId, (t) => endTurn(t, { status: "aborted", sent: false }))
			return NOT_SENT
		}
		live.update(clientTurnId, (t) => photoNotSent(t, sent))
		const outcome = sent.uncertain ? "unknown" : "rejected"
		return { admitted: false, code: sent.code, message: sent.message, outcome }
	}
	const turn = { ...request, attachmentSessionIds: [sent.sessionId] }
	const answer = await streamTurn(live.transport, turn, controller.signal, hooks)
	if (answer.admitted) live.tray.admitted([clientTurnId])
	else settlePhoto(live.tray, clientTurnId, live.find(clientTurnId)?.failure)
	return answer
}

export function createChatStore(
	transport: ChatTransport,
	now: () => number = Date.now,
	tray: PhotoTray = sharedPhotoTray(),
): ChatStore {
	let scope = currentChatScope()
	let snapshot = emptySnapshot(scope)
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
	const live: Live = {
		transport,
		tray,
		controllers,
		update,
		find,
		start(turn) {
			const others = snapshot.turns.filter((t) => t.clientTurnId !== turn.clientTurnId)
			commit({ turns: [...others, startTurn(turn, now())] })
		},
	}

	return {
		read: () => snapshot,
		subscribe(listener) {
			listeners.add(listener)
			return () => listeners.delete(listener)
		},
		send: (message, clientTurnId, signal, withIt) =>
			sendTurn(live, { message, clientTurnId, signal, ...withIt }),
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
			// An Undo that answers after Chat moved on belongs to no one here.
			if (!snapshot.undoing.has(runId)) return
			const undoing = new Set(snapshot.undoing)
			undoing.delete(runId)
			commit({ undoing, undone: undone ? new Set([...snapshot.undone, runId]) : snapshot.undone })
		},
		cut(at) {
			writeCut(scope, at)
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
		rescope(next, carried) {
			scope = next
			if (carried) return commit({ cutAt: readCut(next) })
			for (const controller of controllers.values()) controller.abort()
			controllers.clear()
			commit(emptySnapshot(next))
		},
	}
}

const stores = new WeakMap<ChatTransport, ChatStore>()
let bound: ChatStore | undefined
followChatScope((next, carried) => bound?.rescope(next, carried))
answerReplyStreaming(() => bound?.read().turns.some(isStreaming) ?? false)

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
