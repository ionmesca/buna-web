// The chat draft: one draft shared by the Chat composer, the Ask panel and the "+" sheet's Ask field,
// so text typed in one shows in the others and survives closing them (native ChatComposerModel:
// "draft persists"). It is one person's in one household (status.ts ChatScope): it survives a
// reload there (localStorage under that scope, best effort: a private window or blocked storage
// simply keeps it in memory), and a sign-out or a household switch drops it.
import { useSyncExternalStore } from "react"
import type { ChatAbout } from "./about"
import { type ChatScope, currentChatScope, DRAFT_KEY, followChatScope, scopedKey } from "./status"

export interface ChatDraft {
	get(): string
	set(text: string): void
	clear(): void
	subscribe(listener: () => void): () => void
	/**
	 * Follows Chat to `next`: the text becomes `next`'s stored draft. `carried`: the same person
	 * just learned where they are, so words typed before then stay, and are kept for `next`.
	 */
	rescope(next: ChatScope, carried: boolean): void
}

/** Where a draft keeps its text between page loads; absent keeps it in memory only. */
export interface DraftStorage {
	getItem(key: string): string | null
	setItem(key: string, value: string): void
	removeItem(key: string): void
}

function attempt<T>(run: () => T, fallback: T): T {
	try {
		return run()
	} catch {
		return fallback
	}
}

/** A draft kept for `at` (unknown: in memory until it is known). */
export function createChatDraft(storage?: DraftStorage, at?: ChatScope): ChatDraft {
	let scope = at
	const read = () => {
		const key = scopedKey(DRAFT_KEY, scope)
		return storage && key ? attempt(() => storage.getItem(key) ?? "", "") : ""
	}
	const keep = () => {
		const key = scopedKey(DRAFT_KEY, scope)
		if (storage && key)
			attempt(() => (text ? storage.setItem(key, text) : storage.removeItem(key)), undefined)
	}
	let text = read()
	const listeners = new Set<() => void>()
	const notify = () => {
		for (const listener of [...listeners]) listener()
	}
	const write = (next: string) => {
		if (next === text) return
		text = next
		keep()
		notify()
	}
	return {
		get: () => text,
		set: write,
		clear: () => write(""),
		rescope(next, carried) {
			scope = next
			if (carried && text) keep()
			else text = read()
			notify()
		},
		subscribe(listener) {
			listeners.add(listener)
			return () => listeners.delete(listener)
		},
	}
}

const browserStorage = (): DraftStorage | undefined =>
	attempt(() => (typeof window === "undefined" ? undefined : window.localStorage), undefined)

let shared: ChatDraft | undefined

/** The one draft every composer on this page shares, in Chat's current scope. */
export function sharedChatDraft(): ChatDraft {
	if (!shared) {
		const draft = createChatDraft(browserStorage(), currentChatScope())
		followChatScope(draft.rescope)
		shared = draft
	}
	return shared
}

const cooking = new Map<string, ChatDraft>()
let cookFollows = false

/** What is being typed at one place in Cook: that place's own, and only while the page is open. */
export function cookDraft({ recipeId, step, ingredient }: ChatAbout): ChatDraft {
	if (!cookFollows) {
		cookFollows = true
		followChatScope((next, carried) => {
			for (const draft of cooking.values()) draft.rescope(next, carried)
		})
	}
	const place = `${recipeId}/${ingredient === undefined ? step : `i${ingredient}`}`
	const draft = cooking.get(place) ?? createChatDraft()
	cooking.set(place, draft)
	return draft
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

/** A draft's text and its setter, for a composer. */
export function useChatDraft(draft: ChatDraft): [string, (text: string) => void] {
	const text = useSyncExternalStore(draft.subscribe, draft.get, draft.get)
	return [text, draft.set]
}
