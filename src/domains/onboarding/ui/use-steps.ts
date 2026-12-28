// What each step of the first session does when it is answered: every write goes through an action, a
// failure is said on the page it happened on, and a save that ends after the person has gone on moves
// nobody.
import { useEffect, useRef, useState } from "react"
import { useRunAction } from "@/actions"
import { type Kitchen, useOnboardingState } from "../data"
import { EVERYONE, readPeople, toSetUp } from "../rules"
import type { OnboardingStep } from "../status"
import { useClearDraft, useDraft } from "./draft"
import type { PersonChange } from "./PersonSheet"

/** These pages show a failure in place, so the runner does not toast it too (POL F5). */
const INLINE = { failureShown: "inline" } as const

/** Where onboarding sends the person outside itself. */
export const PLAN = "/plan"

export type Navigate = (to: string, options?: { replace?: boolean }) => void

export const pathOf = (step: OnboardingStep) => `/onboarding/${step}`

/** False once the step is gone. */
function useStillHere() {
	const here = useRef(true)
	useEffect(() => {
		here.current = true
		return () => {
			here.current = false
		}
	}, [])
	return () => here.current
}

/** Out of onboarding to Plan, forgetting the draft: the next visit starts fresh. */
export function useFinish(onNavigate: Navigate) {
	const clear = useClearDraft()
	return () => {
		clear()
		onNavigate(PLAN)
	}
}

/** On to Plan. A household with no meal and no answer yet is written down as skipped first: the session
 *  gate would send it straight back otherwise. */
export function useLeave(onNavigate: Navigate) {
	const finish = useFinish(onNavigate)
	const state = useOnboardingState()
	const skip = useRunAction("skip_onboarding")
	const [error, setError] = useState<string | null>(null)
	const run = async () => {
		setError(null)
		const due =
			state.status !== "ready" || (state.data.isFirstSession && state.data.quickSet === null)
		if (due) {
			const result = await skip.run({}, INLINE)
			if (!result.ok) return setError(result.message)
		}
		finish()
	}
	return { run, pending: skip.pending, error }
}

/** Buna's own two questions, saved together. */
export function useSetUp(owner: string, onSaved: () => void) {
	const [draft] = useDraft()
	const setUp = useRunAction("set_up_kitchen")
	const [error, setError] = useState<string | null>(null)
	const stillHere = useStillHere()
	const run = async () => {
		setError(null)
		const people = readPeople(draft.people ?? "")
		const result = await setUp.run(toSetUp(people, draft.cantEat, owner), INLINE)
		if (!stillHere()) return
		if (result.ok) onSaved()
		else setError(result.message)
	}
	return { run, pending: setUp.pending, error }
}

const sameKeys = (a: readonly string[], b: readonly string[]) =>
	a.length === b.length && a.every((key, index) => key === b[index])

/** The first dinners. Choosing again takes the earlier ones back first, so nobody ends up with six. */
export function useChoose(onPlanned: () => void) {
	const [draft, update] = useDraft()
	const choose = useRunAction("choose_dinners")
	const undo = useRunAction("undo_run")
	const [error, setError] = useState<string | null>(null)
	const stillHere = useStillHere()
	/** `keys` as chosen; none means Buna suggests. */
	const run = async (keys: readonly string[]) => {
		setError(null)
		if (draft.planned && sameKeys(draft.planned.keys, keys)) return onPlanned()
		if (draft.planned) {
			const undone = await undo.run({ runId: draft.planned.runId }, INLINE)
			if (!undone.ok && undone.code !== "nothing_to_undo") return setError(undone.message)
			update({ planned: null })
		}
		const result = await choose.run(keys.length > 0 ? { dishKeys: [...keys] } : {}, INLINE)
		if (!result.ok) return setError(result.message)
		update({ planned: result.runId ? { runId: result.runId, keys: [...keys] } : null })
		if (stillHere()) onPlanned()
	}
	return { run, pending: choose.pending || undo.pending, error }
}

/** Changes on the kitchen page. A change shows at once and is saved behind it. */
export function useKitchenChanges(kitchen: Kitchen) {
	const change = useRunAction("change_person")
	const keep = useRunAction("keep_habit")
	const [error, setError] = useState<string | null>(null)
	const [saving, setSaving] = useState<Record<string, PersonChange>>({})
	const changePerson = async (key: string, now: PersonChange) => {
		setError(null)
		setSaving((all) => ({ ...all, [key]: now }))
		const result = await change.run({ key, ...now }, INLINE)
		setSaving(({ [key]: _saved, ...rest }) => rest)
		if (!result.ok) setError(result.message)
	}
	const keepHabit = async (key: string, kept: boolean) => {
		setError(null)
		const result = await keep.run({ key, keep: kept }, INLINE)
		if (!result.ok) setError(result.message)
	}
	const people = kitchen.people.map((person) => ({ ...person, ...saving[person.key] }))
	return { kitchen: { ...kitchen, people }, changePerson, keepHabit, error }
}

/** What was said about one seat: a person, or everyone. */
export const foodsSaid =
	(cantEat: Readonly<Record<string, readonly string[]>>) =>
	(seat: string): readonly string[] =>
		cantEat[seat] ?? []

/** All a person can't eat, everyone's foods included. */
export const foodsFor =
	(cantEat: Readonly<Record<string, readonly string[]>>) =>
	(seat: string): readonly string[] => [
		...new Set([...(cantEat[EVERYONE] ?? []), ...(cantEat[seat] ?? [])]),
	]
