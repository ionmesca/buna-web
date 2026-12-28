// What the person has said so far, kept across the steps (the step itself lives in the URL). It
// survives a reload in this tab (sessionStorage, guarded: private windows may refuse it), is kept
// per signed-in person (someone else signing in on the tab starts fresh), is cleared when
// onboarding ends, and is never the source of truth for anything written: the actions write.
import { createContext, type ReactNode, useContext, useMemo, useSyncExternalStore } from "react"
import { type AgentKey, isAgentKey } from "../agents"
import type { CantEat } from "../rules"

export interface OnboardingDraft {
	/** Who they said plans with them; null until they said. */
	agent: AgentKey | null
	/** The message was copied: now it is the agent's turn. */
	sent: boolean
	/** Who eats here, as typed for Buna's own agent ("Tom, Noah and Ida"); null until it asked. */
	people: string | null
	cantEat: CantEat
	/** The dishes they chose, in order; null until they touched one. */
	chosen: string[] | null
	/** The dinners already planned from here, so that choosing again replaces them. */
	planned: { runId: string; keys: string[] } | null
}

export interface DraftStore {
	get(): OnboardingDraft
	update(patch: Partial<OnboardingDraft>): void
	/** Onboarding is over: forget the draft, here and in the tab. The screen on its way out is
	 * not re-rendered empty. */
	clear(): void
	subscribe(listener: () => void): () => void
}

const KEY = "buna.onboarding"
const EMPTY: OnboardingDraft = {
	agent: null,
	sent: false,
	people: null,
	cantEat: {},
	chosen: null,
	planned: null,
}

function read(storage: Storage | null, key: string): OnboardingDraft {
	try {
		const raw = storage?.getItem(key)
		if (!raw) return EMPTY
		const kept = JSON.parse(raw) as Partial<OnboardingDraft>
		return {
			agent: isAgentKey(kept.agent) ? kept.agent : null,
			sent: kept.sent === true,
			people: typeof kept.people === "string" ? kept.people : null,
			cantEat: kept.cantEat && typeof kept.cantEat === "object" ? kept.cantEat : {},
			chosen: Array.isArray(kept.chosen) ? kept.chosen : null,
			planned: kept.planned?.runId && Array.isArray(kept.planned.keys) ? kept.planned : null,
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

/**
 * One person's draft (`scope`: their user id). Pass `null` storage (tests, stories) to keep it in
 * memory only.
 */
export function createDraftStore(
	storage: Storage | null = sessionStore(),
	initial?: Partial<OnboardingDraft>,
	scope = "",
): DraftStore {
	const key = `${KEY}:${scope}`
	let draft: OnboardingDraft = { ...read(storage, key), ...initial }
	const listeners = new Set<() => void>()
	const publish = () => {
		for (const listener of listeners) listener()
	}
	return {
		get: () => draft,
		update(patch) {
			draft = { ...draft, ...patch }
			try {
				storage?.setItem(key, JSON.stringify(draft))
			} catch {
				// Storage refused (quota, private window): the draft lives in memory for this visit.
			}
			publish()
		},
		clear() {
			draft = EMPTY
			try {
				storage?.removeItem(key)
			} catch {
				// Nothing to forget if storage refused us.
			}
		},
		subscribe(listener) {
			listeners.add(listener)
			return () => listeners.delete(listener)
		},
	}
}

const DraftContext = createContext<DraftStore | null>(null)

export function DraftProvider({
	store,
	scope,
	children,
}: {
	store?: DraftStore
	/** The signed-in person's id: each person's draft is their own. */
	scope?: string
	children: ReactNode
}) {
	const value = useMemo(
		() => store ?? createDraftStore(undefined, undefined, scope),
		[store, scope],
	)
	return <DraftContext.Provider value={value}>{children}</DraftContext.Provider>
}

function useDraftStore(): DraftStore {
	const store = useContext(DraftContext)
	if (!store) throw new Error("useDraft needs <DraftProvider> above it")
	return store
}

export function useDraft(): [OnboardingDraft, (patch: Partial<OnboardingDraft>) => void] {
	const store = useDraftStore()
	const draft = useSyncExternalStore(store.subscribe, store.get, store.get)
	return [draft, store.update]
}

/** Forgets the draft; onboarding calls it on the way out to Plan. */
export function useClearDraft(): () => void {
	return useDraftStore().clear
}
