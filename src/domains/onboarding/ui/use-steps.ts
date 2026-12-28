// What each step of the first session does when it is answered: every write goes through an action, a
// failure is said on the page it happened on, and a save that ends after the person has gone on moves
// nobody.
import { useEffect, useRef, useState } from "react"
import { type ActionResult, useRunAction } from "@/actions"
import { type Kitchen, useOnboardingState } from "../data"
import type { Table } from "../known"
import { typedTastes } from "../rules"
import type { OnboardingStep } from "../status"
import { type Answer, afterSaving, toSetUp } from "../table"
import { type OnboardingDraft, useDraft, useFinishDraft } from "./draft"
import type { PersonChange } from "./PersonSheet"
import type { SaveTyped } from "./SomethingElse"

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

/** Out of onboarding, to Plan. */
export function useFinish(onNavigate: Navigate) {
	const finish = useFinishDraft()
	return () => {
		finish()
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

/** Who eats here and what they can't, saved together. The kitchen knows it from then on. */
export function useSetUp(answer: Answer, table: Table, onSaved: () => void) {
	const [draft, update] = useDraft()
	const setUp = useRunAction("set_up_kitchen")
	const [error, setError] = useState<string | null>(null)
	const stillHere = useStillHere()
	const run = async () => {
		if (draft.saving) return
		setError(null)
		const said = toSetUp(answer, table)
		update({ saving: true })
		const result = await setUp.run(said, INLINE)
		if (!result.ok) {
			update({ saving: false })
			return setError(result.message)
		}
		const isNew = said.people.some((each) => each.addFoods.length + each.removeFoods.length > 0)
		update({
			...afterSaving(answer, table),
			answered: [],
			saving: false,
			...(isNew ? { planned: afresh(draft.planned) } : {}),
		})
		if (stillHere()) onSaved()
	}
	return { run, error }
}

/** The dinners planned from here, to be chosen again even when the same dishes are: what somebody can't
 *  eat, or likes, is not what it was. */
const afresh = (planned: OnboardingDraft["planned"]) => planned && { ...planned, keys: null }

const sameKeys = (a: readonly string[] | null, b: readonly string[]) =>
	a?.length === b.length && b.every((key, index) => key === a[index])

interface Choice {
	/** As chosen; none means Buna suggests. */
	keys: string[]
	/** Dinners the agent had planned that Buna leaves out of what it suggests. */
	leaveOut: string[]
}

/** The dinners planned from here are gone from the Plan, or somebody changed them there: those stay, and
 *  the new ones go on the evenings that are free. */
const CANT_BE_UNDONE = new Set(["nothing_to_undo", "undo_conflict"])

/** The first dinners. Choosing again takes the earlier ones back first, so nobody ends up with six. */
export function useChoose(onPlanned: () => void) {
	const [draft, update] = useDraft()
	const choose = useRunAction("choose_dinners")
	const undo = useRunAction("undo_run")
	const [error, setError] = useState<string | null>(null)
	const stillHere = useStillHere()

	/** Set while a press is being answered: a second one plans nothing. */
	const busy = useRef(false)

	/** Sends the dishes under `id`. The same id is planned once, however often it is sent. */
	const send = async (id: string, { keys, leaveOut }: Choice): Promise<ActionResult> => {
		update({ asked: { id, keys, leaveOut } })
		const input = keys.length > 0 ? { dishKeys: keys } : leaveOut.length > 0 ? { leaveOut } : {}
		const result = await choose.run(input, { ...INLINE, operationId: id })
		if (result.ok)
			update({ asked: null, planned: result.runId ? { runId: result.runId, keys } : null })
		// Refused is an end. Anything else may be half done: the same id picks it up again.
		else if (result.outcome === "rejected" && result.code !== "server_error")
			update({ asked: null })
		return result
	}

	const plan = async (choice: Choice) => {
		setError(null)
		let { planned } = draft
		// An earlier press may have planned them without us hearing back: ask again before anything else.
		if (draft.asked) {
			const late = await send(draft.asked.id, draft.asked)
			if (!late.ok) return setError(late.message)
			planned = late.runId ? { runId: late.runId, keys: draft.asked.keys } : null
		}
		if (!(planned && sameKeys(planned.keys, choice.keys))) {
			if (planned) {
				const undone = await undo.run({ runId: planned.runId }, INLINE)
				if (!undone.ok && !CANT_BE_UNDONE.has(undone.code)) return setError(undone.message)
				update({ planned: null })
			}
			const result = await send(crypto.randomUUID(), choice)
			if (!result.ok) return setError(result.message)
		}
		if (stillHere()) onPlanned()
	}
	const run = async (choice: Choice) => {
		if (busy.current) return
		busy.current = true
		await plan(choice).finally(() => {
			busy.current = false
		})
	}
	return { run, pending: choose.pending || undo.pending, error }
}

/** What they like, put right or added to. Dinners Buna chose by it are chosen afresh when they are asked for
 *  again. */
export function useTastes() {
	const [draft, update] = useDraft()
	const keep = useRunAction("keep_habit")
	const add = useRunAction("add_tastes")
	/** What Buna chooses would be something else now. */
	const chooseAgain = () => {
		if (draft.planned?.keys?.length === 0) update({ planned: afresh(draft.planned) })
	}
	const keepHabit = (key: string, kept: boolean) => {
		chooseAgain()
		void keep.run({ key, keep: kept })
	}
	/** The last thing that was typed: null once it is saved, or why not. */
	const last = useRef<ReturnType<SaveTyped>>(Promise.resolve(null))
	const adding =
		(kind: "likes" | "dislikes"): SaveTyped =>
		(text) => {
			const said = typedTastes(text)
			if (said.length > 0) chooseAgain()
			last.current =
				said.length > 0
					? add.run({ [kind]: said }, INLINE).then((result) => (result.ok ? null : result.message))
					: Promise.resolve(null)
			return last.current
		}
	/** Goes on once what still stands in a field is saved. Refused, it is said there first; the next press
	 *  goes on without it. */
	const going = useRef(false)
	const afterTyping = (goOn: () => void) => async () => {
		if (going.current) return
		going.current = true
		if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur()
		const refused = await last.current
		last.current = Promise.resolve(null)
		going.current = false
		if (!refused) goOn()
	}
	return {
		chooseAgain,
		keepHabit,
		onLike: adding("likes"),
		onDislike: adding("dislikes"),
		afterTyping,
	}
}

/** Somebody as they are once `now` is saved. */
function changed<T extends Kitchen["people"][number]>(person: T, now: PersonChange = {}): T {
	const { addFoods = [], removeFoods = [], removeRules = [], ...said } = now
	const rules = person.rules.filter((rule) => !removeRules.includes(rule))
	const kept = person.cantEat.filter((food) => !removeFoods.includes(food))
	return { ...person, ...said, rules, cantEat: [...new Set([...kept, ...addFoods])] }
}

/** Changes on the kitchen page. A change shows at once and is saved behind it; a refusal is said wherever
 *  the person is by then. */
export function useKitchenChanges(kitchen: Kitchen) {
	const [draft, update] = useDraft()
	const change = useRunAction("change_person")
	const tastes = useTastes()
	const [saving, setSaving] = useState<Record<string, PersonChange>>({})
	const changePerson = async (key: string, now: PersonChange) => {
		// The newest word on what somebody can't eat: nothing said before it may come back, and dinners
		// chosen from here are chosen again without the food.
		if (now.addFoods ?? now.removeFoods ?? now.removeRules)
			update({ cantEat: {}, planned: afresh(draft.planned) })
		setSaving((all) => ({ ...all, [key]: now }))
		const { name: _name, ...rest } = now
		const result = await change.run({ key, ...now })
		// Somebody here has that name already, which the refusal says. An allergy typed with it still counts.
		if (!result.ok && result.code === "name_conflict" && Object.keys(rest).length > 0)
			await change.run({ key, ...rest })
		setSaving(({ [key]: _saved, ...others }) => others)
	}
	const people = kitchen.people.map((person) => changed(person, saving[person.key]))
	return { kitchen: { ...kitchen, people }, changePerson, ...tastes }
}
