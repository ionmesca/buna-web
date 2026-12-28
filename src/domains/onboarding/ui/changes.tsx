// What is said about somebody on any of these pages is saved the moment it is said: nothing waits in the
// browser for a later page. Until the kitchen has it, every page shows it all the same. Refused, it goes
// from the page again, and a line says why, wherever the person is by then.
import { createContext, type ReactNode, useContext, useRef, useState } from "react"
import { type ActionResult, useRunAction } from "@/actions"
import type { Kitchen } from "../data"
import { type Change, type PersonChange, withChanges } from "../people-changes"
import { useDraft } from "./draft"

interface Changes {
	/** What the kitchen knows, and what is on its way there. */
	on: (kitchen: Kitchen) => Kitchen
	changePerson: (key: string, now: PersonChange) => void
	/** They don't eat here. */
	removePerson: (key: string) => void
	/** Something is on its way. */
	pending: boolean
	/** Once nothing is any more: whether all of it was taken. */
	saved: () => Promise<boolean>
}

const ChangesContext = createContext<Changes | null>(null)

export function useChanges(): Changes {
	const changes = useContext(ChangesContext)
	if (!changes) throw new Error("useChanges needs <ChangesProvider> above it")
	return changes
}

export function ChangesProvider({ children }: { children: ReactNode }) {
	const [, update] = useDraft()
	const change = useRunAction("change_person")
	const remove = useRunAction("remove_person")
	const [underWay, setUnderWay] = useState<readonly Change[]>([])
	const running = useRef(new Set<Promise<boolean>>())

	const follow = (one: Change, answer: Promise<ActionResult>) => {
		// A question was answered about whoever had the name then.
		if (one.now === null || one.now.name !== undefined) update({ answered: [] })
		setUnderWay((all) => [...all, one])
		const done = answer.then(({ ok }) => {
			setUnderWay((all) => all.filter((each) => each !== one))
			running.current.delete(done)
			return ok
		})
		running.current.add(done)
	}

	const changes: Changes = {
		on: (kitchen) => withChanges(kitchen, underWay),
		changePerson: (key, now) => follow({ key, now }, change.run({ key, ...now })),
		removePerson: (key) => follow({ key, now: null }, remove.run({ key })),
		pending: underWay.length > 0,
		saved: async () => {
			let all = true
			while (running.current.size > 0)
				all = (await Promise.all(running.current)).every(Boolean) && all
			return all
		},
	}
	return <ChangesContext.Provider value={changes}>{children}</ChangesContext.Provider>
}
