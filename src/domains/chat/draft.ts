// The chat draft (S8 owns; interface stub by P0.3): one draft shared by the Ask panel and the "+"
// sheet's Ask field, so text typed in one shows in the other and survives closing either.

export interface ChatDraft {
	get(): string
	set(text: string): void
	clear(): void
	subscribe(listener: () => void): () => void
}

export function createChatDraft(): ChatDraft {
	return { get: () => "", set: () => {}, clear: () => {}, subscribe: () => () => {} }
}

/** The shared draft and its setter, for a composer. */
export function useChatDraft(): [string, (text: string) => void] {
	return ["", () => {}]
}
