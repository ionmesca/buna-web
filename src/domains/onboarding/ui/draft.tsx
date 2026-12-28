// What the person has said so far, kept across the steps (the step itself lives in the URL). It
// survives a reload in this tab (sessionStorage, guarded: private windows may refuse it), is kept
// per signed-in person (someone else signing in on the tab starts fresh), lasts an hour once
// onboarding is over (Back from the Plan still knows which dinners to replace), and is never the
// source of truth for anything written: the actions write, and what they saved is read again.
import { createContext, type ReactNode, useContext, useMemo, useSyncExternalStore } from "react"
import { type AgentKey, isAgentKey } from "../agents"
import type { CantEat } from "../rules"
import { type Answer, added, type Guest, NOTHING_SAID, type Typed } from "../table"

/** With what was said about who eats here and what they can't (`Answer`), until it is saved. */
export interface OnboardingDraft extends Answer {
	/** Who they said plans with them; null until they said. */
	agent: AgentKey | null
	/** The agent that had set the kitchen up before they picked this one, by key. */
	before: string | null
	/** The message was copied: now it is the agent's turn. */
	sent: boolean
	/** They said who eats here, also when that is nobody else. */
	seated: boolean
	/** While that is on its way nothing more is said about it, on any page: it would be mixed up with what
	 *  the kitchen knows by then. */
	saving: boolean
	/** The questions about an assumed allergy that were answered, by key. */
	answered: string[]
	/** The dishes they chose, in order; null until they touched one. */
	chosen: string[] | null
	/** The ones among them that they tapped although somebody can't eat them. */
	anyway: string[]
	/** The dinners planned from here, which choosing again replaces. Without `keys` they are replaced
	 *  even when the same dishes are chosen. */
	planned: { runId: string; keys: string[] | null } | null
	/** Dishes sent to be planned whose answer hasn't come: asked again under the same id. */
	asked: { id: string; keys: string[]; leaveOut: string[] } | null
	/** When onboarding was over. */
	doneAt: number | null
}

export interface DraftStore {
	get(): OnboardingDraft
	update(patch: Partial<OnboardingDraft>): void
	/** Onboarding is over. Whoever comes back within the hour finds what they said. */
	finish(): void
	subscribe(listener: () => void): () => void
}

const KEY = "buna.onboarding"
const LASTS_MS = 60 * 60 * 1000
const EMPTY: OnboardingDraft = {
	agent: null,
	before: null,
	sent: false,
	...NOTHING_SAID,
	seated: false,
	saving: false,
	answered: [],
	chosen: null,
	anyway: [],
	planned: null,
	asked: null,
	doneAt: null,
}

const texts = (value: unknown): string[] | null =>
	Array.isArray(value) && value.every((each) => typeof each === "string") ? value : null

const wordsIn = (value: unknown): Record<string, string> =>
	Object.fromEntries(
		Object.entries((value ?? {}) as Record<string, unknown>).flatMap(([key, word]) =>
			typeof word === "string" ? [[key, word]] : [],
		),
	)

/** Foods that were said, and only those: another version kept them differently. */
const foodsIn = (value: unknown): CantEat =>
	Object.fromEntries(
		Object.entries((value ?? {}) as CantEat).filter(
			([, said]) =>
				typeof said === "object" &&
				!Array.isArray(said) &&
				Object.values(said).every((off) => typeof off === "boolean"),
		),
	)

const typedIn = (value: Partial<Typed> | null | undefined): Typed | null => {
	const foods = texts(value?.foods)
	return typeof value?.who === "string" && foods ? { who: value.who, foods } : null
}

const guestsIn = (value: unknown): Guest[] =>
	(Array.isArray(value) ? value : []).flatMap((each: Partial<Guest> | null): Guest[] => {
		const { key, name, card } = each ?? {}
		if (typeof key !== "string" || !/^seat-\d+$/.test(key) || typeof name !== "string") return []
		return [{ key, name, ...(typeof card === "string" ? { card } : {}) }]
	})

const askedIn = (value: Partial<NonNullable<OnboardingDraft["asked"]>> | null | undefined) => {
	const keys = texts(value?.keys)
	return value?.id && keys ? { id: value.id, keys, leaveOut: texts(value.leaveOut) ?? [] } : null
}

function read(storage: Storage | null, key: string): OnboardingDraft {
	try {
		const raw = storage?.getItem(key)
		if (!raw) return EMPTY
		const kept = JSON.parse(raw) as Partial<OnboardingDraft>
		if (kept.doneAt && Date.now() - kept.doneAt > LASTS_MS) return EMPTY
		const { planned } = kept
		return {
			agent: isAgentKey(kept.agent) ? kept.agent : null,
			before: typeof kept.before === "string" ? kept.before : null,
			sent: kept.sent === true,
			names: typeof kept.names === "string" ? kept.names : "",
			guests: guestsIn(kept.guests),
			called: wordsIn(kept.called),
			gone: texts(kept.gone) ?? [],
			seated: kept.seated === true,
			saving: false,
			// The field is gone with the page: what stood in it is said.
			cantEat: added({ cantEat: foodsIn(kept.cantEat), typed: typedIn(kept.typed) }).cantEat,
			typed: null,
			answered: texts(kept.answered) ?? [],
			chosen: texts(kept.chosen),
			anyway: texts(kept.anyway) ?? [],
			planned: planned?.runId ? { runId: planned.runId, keys: texts(planned.keys) } : null,
			asked: askedIn(kept.asked),
			doneAt: kept.doneAt ?? null,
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
	const keep = (now: OnboardingDraft) => {
		draft = now
		try {
			storage?.setItem(key, JSON.stringify(draft))
		} catch {
			// Storage refused (quota, private window): the draft lives in memory for this visit.
		}
		publish()
	}
	return {
		get: () => draft,
		update: (patch) => keep({ ...draft, doneAt: null, ...patch }),
		finish: () =>
			keep({
				...draft,
				doneAt: Date.now(),
				// The Plan may change from here on, so the same dishes are planned afresh.
				planned: draft.planned && { ...draft.planned, keys: null },
			}),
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

/** For the way out to Plan. */
export function useFinishDraft(): () => void {
	return useDraftStore().finish
}
