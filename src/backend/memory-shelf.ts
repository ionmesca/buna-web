// What the screen memory (memory.ts) puts in this browser's storage: one index naming the account it
// belongs to, one item per remembered answer, and one per pictured screen. All of it goes together.
export type MemoryStorage = Pick<Storage, "getItem" | "setItem" | "removeItem" | "key" | "length">

const INDEX = "buna.screens"
const ENTRY = "buna.screens/"
/** Read by public/last-screen.js too. */
const PICTURE = "buna.screens/picture/"
/** Kept answers beyond this many, the least recently kept go (Plan's keys carry today's date). */
export const MEMORY_ENTRIES = 28
/** A larger answer is not kept: storage is small and shared with the rest of the app. */
export const MEMORY_ENTRY_CHARS = 400_000

export const attempt = <T>(read: () => T, fallback: T): T => {
	try {
		return read()
	} catch {
		return fallback
	}
}

interface Index {
	owner: string
	at: Record<string, number>
}

/** The kept answers in storage: one index naming their owner, one item per answer. */
export function shelf(storage: MemoryStorage) {
	const index = (): Index | undefined =>
		attempt(() => {
			const value = JSON.parse(storage.getItem(INDEX) ?? "null") as Index | null
			return value && typeof value.owner === "string" && value.at ? value : undefined
		}, undefined)
	const wipe = () =>
		attempt(() => {
			const keys: string[] = []
			for (let i = 0; i < storage.length; i++) {
				const key = storage.key(i)
				if (key === INDEX || key?.startsWith(ENTRY)) keys.push(key)
			}
			for (const key of keys) storage.removeItem(key)
		}, undefined)
	/** The index, its owner's from now on: what another account kept goes first. */
	const claim = (owner: string): Index => {
		const kept = index()
		if (kept?.owner === owner) return kept
		wipe()
		return { owner, at: {} }
	}
	return {
		owner: () => index()?.owner,
		wipe,
		read: (key: string) =>
			attempt(() => {
				const text = storage.getItem(ENTRY + key)
				return text == null ? undefined : { raw: JSON.parse(text) as unknown }
			}, undefined),
		/** True when an answer that was remembered has changed. */
		write(owner: string, answers: Array<[string, unknown]>, now: number): boolean {
			const kept = claim(owner)
			const at = kept.at
			let changed = false
			try {
				for (const [key, raw] of answers) {
					const text = JSON.stringify(raw)
					const before = storage.getItem(ENTRY + key)
					if (before !== null && before !== text) changed = true
					if (text.length > MEMORY_ENTRY_CHARS) {
						storage.removeItem(ENTRY + key)
						delete at[key]
						continue
					}
					storage.setItem(ENTRY + key, text)
					at[key] = now
				}
				const stale = Object.keys(at)
					.sort((a, b) => (at[b] ?? 0) - (at[a] ?? 0))
					.slice(MEMORY_ENTRIES)
				for (const key of stale) {
					storage.removeItem(ENTRY + key)
					delete at[key]
				}
				storage.setItem(INDEX, JSON.stringify(kept))
			} catch {
				wipe() // storage full or refused: keep nothing rather than half an index
			}
			return changed
		},
		/** Pictures stand beside the answers, outside their count: there is one per screen at most. */
		putPicture: (owner: string, screen: string, picture: unknown) =>
			attempt(() => {
				const text = JSON.stringify(picture)
				if (text.length > MEMORY_ENTRY_CHARS) return false
				storage.setItem(INDEX, JSON.stringify(claim(owner)))
				storage.setItem(PICTURE + screen, text)
				return true
			}, false),
		dropPicture: (screen: string) => attempt(() => storage.removeItem(PICTURE + screen), undefined),
	}
}
