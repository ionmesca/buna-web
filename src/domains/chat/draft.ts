// The chat draft: one draft shared by the Chat composer, the Ask panel and the "+" sheet's Ask field,
// so text typed in one shows in the others and survives closing them (native ChatComposerModel:
// "draft persists"). It also survives a reload on this device (localStorage, best effort: a
// private window or blocked storage simply keeps it in memory).
import { useSyncExternalStore } from "react"

export interface ChatDraft {
	get(): string
	set(text: string): void
	clear(): void
	subscribe(listener: () => void): () => void
}

/** Where a draft keeps its text between page loads; absent keeps it in memory only. */
export interface DraftStorage {
	getItem(key: string): string | null
	setItem(key: string, value: string): void
	removeItem(key: string): void
}

const KEY = "buna.chat.draft"

function attempt<T>(run: () => T, fallback: T): T {
	try {
		return run()
	} catch {
		return fallback
	}
}

export function createChatDraft(storage?: DraftStorage): ChatDraft {
	let text = storage ? attempt(() => storage.getItem(KEY) ?? "", "") : ""
	const listeners = new Set<() => void>()
	const write = (next: string) => {
		if (next === text) return
		text = next
		if (storage)
			attempt(() => (next ? storage.setItem(KEY, next) : storage.removeItem(KEY)), undefined)
		for (const listener of [...listeners]) listener()
	}
	return {
		get: () => text,
		set: write,
		clear: () => write(""),
		subscribe(listener) {
			listeners.add(listener)
			return () => listeners.delete(listener)
		},
	}
}

const browserStorage = (): DraftStorage | undefined =>
	attempt(() => (typeof window === "undefined" ? undefined : window.localStorage), undefined)

let shared: ChatDraft | undefined

/** The one draft every composer on this page shares. */
export function sharedChatDraft(): ChatDraft {
	shared ??= createChatDraft(browserStorage())
	return shared
}

/**
 * Words a voice call heard but no request carried (native preserveDraft), so the person can finish
 * them by typing. They follow anything already typed rather than replacing it.
 */
export function handBack(draft: ChatDraft, words: string): void {
	const spoken = words.trim()
	if (!spoken) return
	const typed = draft.get().trimEnd()
	draft.set(typed ? `${typed} ${spoken}` : spoken)
}

/** The shared draft and its setter, for a composer. */
export function useChatDraft(): [string, (text: string) => void] {
	const draft = sharedChatDraft()
	const text = useSyncExternalStore(draft.subscribe, draft.get, draft.get)
	return [text, draft.set]
}
