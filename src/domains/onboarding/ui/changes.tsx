// What is said about somebody on any of these pages is saved the moment it is said: nothing waits in the
// browser for a later page. One after the other, in the order it was said, so that "off" and "on again" never
// arrive the wrong way round. Until the kitchen has it, every page shows it all the same.
// A food that couldn't be saved stays in sight as well, and the page says so until it is: the main button
// tries again before it goes on. Anything else that is refused goes from the page, and a line says why.
import { createContext, type ReactNode, useContext, useEffect, useRef, useState } from "react"
import { useRunAction, useRunner } from "@/actions"
import type { Kitchen } from "../data"
import {
	adds,
	type Change,
	type PersonChange,
	type Unsaved,
	unsavedText,
	withChanges,
	without,
} from "../people-changes"
import { byCard } from "../table"
import { useDraft } from "./draft"
import { useWarnOnLeaving } from "./use-warn-on-leaving"

interface Changes {
	/** What the kitchen knows, and what was said on top of it. */
	on: (kitchen: Kitchen) => Kitchen
	changePerson: (key: string, now: PersonChange) => void
	/** They don't eat here. */
	removePerson: (key: string) => void
	/** Something is on its way. */
	pending: boolean
	/** Some food couldn't be saved, for somebody who eats here. */
	hasUnsaved: boolean
	/** The foods that couldn't be saved, whose they are, and why. */
	failure: (kitchen: Kitchen) => string | null
	/** Once nothing is on its way any more: whether the kitchen has all of it. Foods it couldn't take are
	 *  sent once more first. */
	saved: () => Promise<boolean>
}

const ChangesContext = createContext<Changes | null>(null)

export function useChanges(): Changes {
	const changes = useContext(ChangesContext)
	if (!changes) throw new Error("useChanges needs <ChangesProvider> above it")
	return changes
}

interface Said {
	underWay: readonly Change[]
	unsaved: readonly Unsaved[]
}

/** What was said, and who is told about it. The ref is ahead of the page by a render. */
function useSaid() {
	const now = useRef<Said>({ underWay: [], unsaved: [] })
	const [said, setSaid] = useState(now.current)
	const put = (change: (said: Said) => Partial<Said>) => {
		now.current = { ...now.current, ...change(now.current) }
		setSaid(now.current)
	}
	return { now, said, put }
}

function useSave() {
	const runner = useRunner()
	const remove = useRunAction("remove_person")
	const here = useRef(true)
	useEffect(() => {
		here.current = true
		return () => {
			here.current = false
		}
	}, [])

	return ({ key, now: what }: Change) =>
		what === null
			? remove.run({ key })
			: runner.run(
					"change_person",
					{ key, ...what },
					{
						source: "pointer",
						// The page says it, for as long as there is a page. Asked at the answer.
						get failureShown() {
							return adds(what) && here.current ? ("inline" as const) : undefined
						},
					},
				)
}

export function ChangesProvider({ children }: { children: ReactNode }) {
	const [, update] = useDraft()
	const save = useSave()
	const { now, said, put } = useSaid()
	const last = useRef<Promise<void>>(Promise.resolve())
	const refusals = useRef(0)
	/** `before` is why it couldn't be saved the last time. */
	const send = (one: Change, before?: string) => {
		put(({ underWay }) => ({ underWay: [...underWay, one] }))
		last.current = last.current.then(async () => {
			const result = await save(one)
			const isGone = one.now === null ? result.ok : !result.ok && result.code === "not_found"
			const isLost = !result.ok && adds(one.now)
			if (!result.ok && !(isLost && isGone)) refusals.current += 1
			put(({ underWay, unsaved }) => {
				const later = underWay.filter((each) => each !== one)
				if (result.ok || !isLost)
					return {
						underWay: later,
						unsaved: unsaved.map((each) =>
							isGone && each.key === one.key ? { ...each, isGone } : each,
						),
					}
				const lost: Unsaved = { ...one, why: (isGone && before) || result.message, isGone }
				// Taken back or said again since: that is what counts.
				return {
					underWay: later,
					unsaved: [...unsaved, ...later.reduce<Unsaved[]>(without, [lost])],
				}
			})
		})
	}

	const say = (one: Change) => {
		// A question was answered about whoever had the name then.
		if (one.now === null || one.now.name !== undefined)
			update((draft) => ({ answered: [], given: byCard(draft.given) }))
		// Said again, or taken back: what couldn't be saved before no longer matters.
		put(({ unsaved }) => ({ unsaved: without(unsaved, one) }))
		send(one)
	}

	const saved = async () => {
		const again = now.current.unsaved
		put(() => ({ unsaved: [] }))
		for (const { key, now, why } of again) send({ key, now }, why)
		const before = refusals.current
		while (now.current.underWay.length > 0) await last.current
		return refusals.current === before && now.current.unsaved.every(({ isGone }) => isGone)
	}

	const pending = said.underWay.length > 0
	const hasUnsaved = said.unsaved.some(({ isGone }) => !isGone)
	useWarnOnLeaving(pending || hasUnsaved)
	const changes: Changes = {
		on: (kitchen) => withChanges(kitchen, [...said.unsaved, ...said.underWay]),
		changePerson: (key, now) => say({ key, now }),
		removePerson: (key) => say({ key, now: null }),
		pending,
		hasUnsaved,
		failure: (kitchen) => unsavedText(kitchen, said.unsaved),
		saved,
	}
	return <ChangesContext.Provider value={changes}>{children}</ChangesContext.Provider>
}
