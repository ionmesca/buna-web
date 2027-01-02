// Where the person is in onboarding: what they picked and what they are in the middle of, kept across the
// steps (the step itself lives in the URL). Who eats here and what they can't is not in it: that is
// saved the moment it is said (./changes.tsx). It
// survives a reload in this tab (sessionStorage, guarded: private windows may refuse it), is kept
// per signed-in person (someone else signing in on the tab starts fresh), lasts an hour once
// onboarding is over (Back from the Plan still knows which dinners to replace), and is never the
// source of truth for anything written: the actions write, and what they saved is read again.
import { createContext, type ReactNode, useContext, useMemo, useSyncExternalStore } from "react"
import { type AgentKey, isAgentKey } from "../agents"
import type { Given } from "../table"

export interface OnboardingDraft {
	/** Who they said plans with them; null until they said. */
	agent: AgentKey | null
	/** The agent that had set the kitchen up before they picked this one, by key. */
	before: string | null
	/** The connections there were when they picked it, by id; null until that is known. */
	connections: string[] | null
	/** The message was copied: now it is the agent's turn. */
	sent: boolean
	/** The sentence about who else eats here, as it stands in its field. */
	names: string
	/** Whom a food was given to by a tap for everyone. */
	given: Given
	/** The assumed allergies somebody said they can eat after all, by the question's key. */
	answered: string[]
	/** The dishes they chose, in order; null until they touched one. */
	chosen: string[] | null
	/** Who can't eat which of them, as it stood there when they were tapped all the same. */
	anyway: string[]
	/** The dinners planned from here, which choosing again replaces. Without `keys` they are replaced
	 *  even when the same dishes are chosen, and so they are when they would have to keep to something else. */
	planned: { runId: string; keys: string[] | null; keepsTo: string } | null
	/** Dishes sent to be planned whose answer hasn't come: asked again under the same id. */
	asked: { id: string; keys: string[]; leaveOut: string[]; keepsTo: string } | null
	/** When onboarding was over. */
	doneAt: number | null
}

type DraftPatch = Partial<OnboardingDraft> | ((now: OnboardingDraft) => Partial<OnboardingDraft>)

export interface DraftStore {
	get(): OnboardingDraft
	update(patch: DraftPatch): void
	/** Onboarding is over. Whoever comes back within the hour finds what they said. */
	finish(): void
	subscribe(listener: () => void): () => void
}

const KEY = "buna.onboarding"
const LASTS_MS = 60 * 60 * 1000
const EMPTY: OnboardingDraft = {
	agent: null,
	before: null,
	connections: null,
	sent: false,
	names: "",
	given: {},
	answered: [],
	chosen: null,
	anyway: [],
	planned: null,
	asked: null,
	doneAt: null,
}

const texts = (value: unknown): string[] | null =>
	Array.isArray(value) && value.every((each) => typeof each === "string") ? value : null

const text = (value: unknown): string => (typeof value === "string" ? value : "")

const givenIn = (value: unknown): Given =>
	Object.fromEntries(
		Object.entries((value ?? {}) as Record<string, unknown>).flatMap(([food, keys]) => {
			const known = texts(keys)
			return known ? [[food, known]] : []
		}),
	)

const plannedIn = (value: Partial<NonNullable<OnboardingDraft["planned"]>> | null | undefined) =>
	value?.runId
		? { runId: value.runId, keys: texts(value.keys), keepsTo: text(value.keepsTo) }
		: null

const askedIn = (value: Partial<NonNullable<OnboardingDraft["asked"]>> | null | undefined) => {
	const keys = texts(value?.keys)
	if (!value?.id || !keys) return null
	return { id: value.id, keys, leaveOut: texts(value.leaveOut) ?? [], keepsTo: text(value.keepsTo) }
}

function read(storage: Storage | null, key: string): OnboardingDraft {
	try {
		const raw = storage?.getItem(key)
		if (!raw) return EMPTY
		const kept = JSON.parse(raw) as Partial<OnboardingDraft>
		if (kept.doneAt && Date.now() - kept.doneAt > LASTS_MS) return EMPTY
		return {
			agent: isAgentKey(kept.agent) ? kept.agent : null,
			before: typeof kept.before === "string" ? kept.before : null,
			connections: texts(kept.connections),
			sent: kept.sent === true,
			names: text(kept.names),
			given: givenIn(kept.given),
			answered: texts(kept.answered) ?? [],
			chosen: texts(kept.chosen),
			anyway: texts(kept.anyway) ?? [],
			planned: plannedIn(kept.planned),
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
		update: (patch) =>
			keep({ ...draft, doneAt: null, ...(typeof patch === "function" ? patch(draft) : patch) }),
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

export function useDraft(): [OnboardingDraft, DraftStore["update"]] {
	const store = useDraftStore()
	const draft = useSyncExternalStore(store.subscribe, store.get, store.get)
	return [draft, store.update]
}

/** For the way out to Plan. */
export function useFinishDraft(): () => void {
	return useDraftStore().finish
}
