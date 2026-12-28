// What each step of the first session does when it is answered: every write goes through an action, a
// failure is said on the page it happened on, and a save that ends after the person has gone on moves
// nobody.
import { useEffect, useRef, useState } from "react"
import { type ActionResult, useRunAction } from "@/actions"
import { openQuestions } from "../assumed"
import { type Kitchen, useOnboardingState } from "../data"
import { isTheirs, YOU } from "../people-changes"
import { typedTastes } from "../rules"
import type { OnboardingStep } from "../status"
import { forJoiners, joining, seatsOf } from "../table"
import { useChanges } from "./changes"
import { type OnboardingDraft, useDraft, useFinishDraft } from "./draft"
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
	const changes = useChanges()
	const [error, setError] = useState<string | null>(null)
	const [saving, setSaving] = useState(false)
	const stillHere = useStillHere()
	const run = async () => {
		setError(null)
		setSaving(true)
		const read = changes.unsaved()
		await changes.saved()
		setSaving(false)
		// The page says from now on what couldn't be saved. Whoever has read all of it goes all the same.
		if (!stillHere() || changes.unsaved().some((food) => !read.includes(food))) return
		const due =
			state.status !== "ready" || (state.data.isFirstSession && state.data.quickSet === null)
		if (due) {
			const result = await skip.run({}, INLINE)
			if (!result.ok) return setError(result.message)
		}
		if (stillHere()) finish()
	}
	return { run, pending: saving || skip.pending, error }
}

/** The main button of a page that is saved before it goes on. A second press meanwhile does nothing. */
function useNext(
	/** `message` is left out where it has been said already. */
	save: () => Promise<{ ok: true } | { ok: false; message?: string }>,
	onSaved: () => void,
) {
	const [error, setError] = useState<string | null>(null)
	const [pending, setPending] = useState(false)
	const busy = useRef(false)
	const stillHere = useStillHere()
	const run = async () => {
		if (busy.current) return
		busy.current = true
		setPending(true)
		setError(null)
		const result = await save()
		busy.current = false
		setPending(false)
		if (!result.ok) return setError(result.message ?? null)
		if (stillHere()) onSaved()
	}
	return { run, pending, error }
}

/** As many as a kitchen seats, and what the backend says about more. */
const SEATS = 10
const TOO_MANY = { ok: false, message: `Name 1 to ${SEATS} people.` } as const

/** Whoever the sentence names gets a card, and so does the signed-in person: from then on what is said
 *  about them is theirs. */
export function useJoin(kitchen: Kitchen, onSaved: () => void) {
	const [{ names, given }, update] = useDraft()
	const changes = useChanges()
	const setUp = useRunAction("set_up_kitchen")
	const save = async () => {
		const joiners = joining(names, kitchen)
		// What was said about everyone counts for them as well.
		const everyone = forJoiners(seatsOf(kitchen), given, joiners)
		const added = joiners.map((name) => ({ name, ...everyone.said }))
		const you = kitchen.people
			.filter((person) => person.you)
			.map(({ key, name }) => ({ key, name }))
		if (added.length === 0 && you.every(({ key }) => key !== YOU)) return { ok: true } as const
		if (kitchen.people.length + added.length > SEATS) return TOO_MANY
		// A new Leo is somebody else only once the Leo before goes by his new name.
		if (!(await changes.saved())) return { ok: false } as const
		const result = await setUp.run({ people: [...you, ...added], gone: [], seen: [] }, INLINE)
		if (result.ok)
			update((now) => ({
				...(now.names === names ? { names: "" } : {}),
				given: { ...now.given, ...everyone.given },
			}))
		return result
	}
	return useNext(save, onSaved)
}

/** What still stands in a field is said once the field is left. */
const leaveField = () => {
	if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur()
}

/** Everybody on the page was asked what they can't eat. The foods themselves are saved by then. */
export function useAsked(kitchen: Kitchen, onSaved: () => void) {
	const [{ answered }, update] = useDraft()
	const changes = useChanges()
	const setUp = useRunAction("set_up_kitchen")
	const latest = useRef({ kitchen, answered })
	useEffect(() => {
		latest.current = { kitchen, answered }
	})
	const save = async () => {
		leaveField()
		if (!(await changes.saved())) return { ok: false } as const
		const now = latest.current
		// An agent assumed something more in the meantime: that is asked first.
		if (openQuestions(now.kitchen.assumedAllergies, seatsOf(now.kitchen), now.answered).length > 0)
			return { ok: false } as const
		// Somebody it added stands on no page yet. They stay, and are asked about next.
		const seen = now.kitchen.people.filter((person) =>
			kitchen.people.some(({ key }) => isTheirs(person, key)),
		)
		const people = seen.map(({ key, name }) => ({ key, name, addFoods: [], removeFoods: [] }))
		// One that comes only now was shown to nobody: it stays open, and is asked next.
		const guesses = now.kitchen.assumedAllergies.map(({ who, what }) => ({ who, what }))
		const result = await setUp.run({ people, gone: [], seen: guesses }, INLINE)
		if (!result.ok) return result
		update((draft) => ({ answered: draft.answered.filter((key) => !now.answered.includes(key)) }))
		const isNew = (guess: { who: string; what: string }) =>
			!guesses.some(({ who, what }) => who === guess.who && what === guess.what)
		return { ok: !latest.current.kitchen.assumedAllergies.some(isNew) } as const
	}
	return useNext(save, onSaved)
}

/** The dinners planned from here, to be chosen again even when the same dishes are: what they like is not
 *  what it was. */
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

/** The first dinners. Choosing again takes the earlier ones back first, so nobody ends up with six. The same
 *  dishes stay planned, unless what a dinner has to keep to (`keepsTo`) is not what it was. */
export function useChoose(keepsTo: string, onPlanned: () => void) {
	const [draft, update] = useDraft()
	const choose = useRunAction("choose_dinners")
	const undo = useRunAction("undo_run")
	const [error, setError] = useState<string | null>(null)
	const stillHere = useStillHere()
	/** Set while a press is being answered: a second one plans nothing. */
	const busy = useRef(false)

	/** Sends the dishes under `id`. The same id is planned once, however often it is sent. */
	const send = async (
		id: string,
		{ keys, leaveOut, keepsTo }: Choice & { keepsTo: string },
	): Promise<ActionResult> => {
		update({ asked: { id, keys, leaveOut, keepsTo } })
		const input = keys.length > 0 ? { dishKeys: keys } : leaveOut.length > 0 ? { leaveOut } : {}
		const result = await choose.run(input, { ...INLINE, operationId: id })
		if (result.ok)
			update({ asked: null, planned: result.runId ? { runId: result.runId, keys, keepsTo } : null })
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
			const { keys, keepsTo } = draft.asked
			planned = late.runId ? { runId: late.runId, keys, keepsTo } : null
		}
		if (!(planned && planned.keepsTo === keepsTo && sameKeys(planned.keys, choice.keys))) {
			if (planned) {
				// No "Undone": its Undo would bring the earlier dinners back beside the new ones.
				const undone = await undo.run({ runId: planned.runId }, { ...INLINE, shownIn: "screen" })
				if (!undone.ok && !CANT_BE_UNDONE.has(undone.code)) return setError(undone.message)
				update({ planned: null })
			}
			const result = await send(crypto.randomUUID(), { ...choice, keepsTo })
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

/** Goes on once the kitchen has everything that was said about somebody. */
export function useOnceSaved(goOn: () => void) {
	const { saved } = useChanges()
	return useNext(async () => ({ ok: await saved() }), goOn)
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
		leaveField()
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
