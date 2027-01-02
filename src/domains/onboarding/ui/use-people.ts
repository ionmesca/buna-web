// Changes to whoever sits here, from any page that shows them.
import type { Kitchen } from "../data"
import type { PersonChange } from "../people-changes"
import { byCard, idOf, personOf } from "../table"
import { useChanges } from "./changes"
import { useDraft } from "./draft"

export function usePeople({ people }: Kitchen) {
	const [, update] = useDraft()
	const { changePerson, removePerson } = useChanges()
	/** Somebody gets another name, or leaves. A question was answered about whoever had the name then, and
	 *  whoever joined by a name is known by their card from now on. */
	const namesMove = () => update((draft) => ({ answered: [], given: byCard(draft.given, people) }))
	return {
		change: (key: string, now: PersonChange) => {
			const person = personOf(people, key)
			if (now.name !== undefined) namesMove()
			changePerson(person ? idOf(person) : key, now)
		},
		/** They don't eat here. */
		remove: (key: string) => {
			namesMove()
			removePerson(key)
		},
	}
}
