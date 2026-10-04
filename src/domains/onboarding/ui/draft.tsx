// What the person has said so far, kept across the steps (the step itself lives in the URL). It
// survives a reload in this tab (sessionStorage, guarded: private windows may refuse it) and is
// never the source of truth for anything written: the actions write, the backend answers.
import { createContext, type ReactNode, useContext, useMemo, useSyncExternalStore } from "react"
import type { KeepOffPick } from "../allergens"

export interface OnboardingDraft {
	/** The table sentence ("Me, Sam, Mia and Leo"). */
	text: string
	picks: KeepOffPick[]
	/** Recommendation cards the person left out. */
	leftOut: string[]
	/** This visit asked for the first plan since the table last changed. */
	asked: boolean
}

export interface DraftStore {
	get(): OnboardingDraft
	update(patch: Partial<OnboardingDraft>): void
	subscribe(listener: () => void): () => void
}

const KEY = "buna.onboarding.draft"
const EMPTY: OnboardingDraft = { text: "", picks: [], leftOut: [], asked: false }

function read(storage: Storage | null): OnboardingDraft {
	try {
		const raw = storage?.getItem(KEY)
		if (!raw) return EMPTY
		const parsed = JSON.parse(raw) as Partial<OnboardingDraft>
		return {
			text: typeof parsed.text === "string" ? parsed.text : "",
			picks: Array.isArray(parsed.picks) ? parsed.picks : [],
			leftOut: Array.isArray(parsed.leftOut) ? parsed.leftOut : [],
			asked: parsed.asked === true,
		}
	} catch {
		return EMPTY
	}
}

function sessionStore(): Storage | null {
	try {
		return typeof window === "undefined" ? null : window.sessionStorage
	} catch {
		return null
	}
}

/** One draft. Pass `null` storage (tests, stories) to keep it in memory only. */
export function createDraftStore(
	storage: Storage | null = sessionStore(),
	initial?: Partial<OnboardingDraft>,
): DraftStore {
	let draft: OnboardingDraft = { ...read(storage), ...initial }
	const listeners = new Set<() => void>()
	return {
		get: () => draft,
		update(patch) {
			draft = { ...draft, ...patch }
			try {
				storage?.setItem(KEY, JSON.stringify(draft))
			} catch {
				// Storage refused (quota, private window): the draft lives in memory for this visit.
			}
			for (const listener of listeners) listener()
		},
		subscribe(listener) {
			listeners.add(listener)
			return () => listeners.delete(listener)
		},
	}
}

const DraftContext = createContext<DraftStore | null>(null)

export function DraftProvider({ store, children }: { store?: DraftStore; children: ReactNode }) {
	const value = useMemo(() => store ?? createDraftStore(), [store])
	return <DraftContext.Provider value={value}>{children}</DraftContext.Provider>
}

export function useDraft(): [OnboardingDraft, (patch: Partial<OnboardingDraft>) => void] {
	const store = useContext(DraftContext)
	if (!store) throw new Error("useDraft needs <DraftProvider> above it")
	const draft = useSyncExternalStore(store.subscribe, store.get, store.get)
	return [draft, store.update]
}
