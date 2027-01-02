// Rules in somebody's own words that are tapped off where Buna asks what they can't eat. The kitchen can't be
// told to write one down again word for word, so they only go once the page is left: until then a second tap
// has changed nothing. A rule that is lost on the way out stays, never the other way round.
// What still stands in the field is said last, after the page has sent this: so nothing here waits for a render.
import { useRef, useState } from "react"
import type { KitchenPerson } from "../data"
import { EVERYONE, seatKey, toggled } from "../rules"
import { type Given, holdersOf, idOf, personOf, sharedRules } from "../table"
import { useChanges } from "./changes"
import { useOnLeaving } from "./NameField"

type Off = Readonly<Record<string, readonly string[]>>

const lacks = (off: Off, seat: KitchenPerson): KitchenPerson => ({
	...seat,
	rules: seat.rules.filter((rule) => !off[idOf(seat)]?.includes(rule)),
})

export function useRulesOff(seats: readonly KitchenPerson[], given: Given) {
	const { changePerson } = useChanges()
	const [off, show] = useState<Off>({})
	const now = useRef(off)
	/** Those that were sent, and may still stand in `seats`. */
	const sent = useRef<Off>({})
	const setOff = (next: Off) => {
		now.current = next
		show(next)
	}
	const offOf = (seat: KitchenPerson) => off[idOf(seat)] ?? []
	const isOn = (seat: KitchenPerson, rule: string) => !offOf(seat).includes(rule)
	const about = (who: string) => {
		const seat = personOf(seats, who)
		return who === EVERYONE ? seats : seat ? [seat] : []
	}
	const goneOf = (who: string) =>
		sharedRules(about(who)).filter((rule) => !about(who).every((seat) => isOn(seat, rule)))
	const put = (holders: readonly KitchenPerson[], next: (had: readonly string[]) => string[]) =>
		setOff({
			...now.current,
			...Object.fromEntries(
				holders.map((seat) => [idOf(seat), next(now.current[idOf(seat)] ?? [])]),
			),
		})
	const send = () => {
		sent.current = now.current
		for (const seat of seats) {
			const removeRules = seat.rules.filter((rule) => now.current[idOf(seat)]?.includes(rule))
			if (removeRules.length > 0) changePerson(idOf(seat), { removeRules })
		}
		setOff({})
	}
	useOnLeaving(send)
	return {
		/** Everyone, each without what was tapped off. */
		seats: seats.map((seat) => lacks(off, seat)),
		/** What one of them has in their own words, or each of them has, with what was tapped off. */
		rulesOf: (who: string) => sharedRules(about(who)),
		goneOf,
		onRule: (who: string, rule: string) => {
			const isGone = goneOf(who).includes(rule)
			const holders = who === EVERYONE ? holdersOf(seats, given, rule) : about(who)
			put(isGone ? about(who) : holders, (had) =>
				isGone ? had.filter((each) => each !== rule) : toggled(had, rule),
			)
		},
		/** Typed once more, it holds. Everyone as they are then: one that is on its way out has to be said again. */
		typed: (who: string, foods: readonly string[]) => {
			const again = foods.map(seatKey)
			put(about(who), (had) => had.filter((rule) => !again.includes(seatKey(rule))))
			const stand = seats.map((seat) => lacks(sent.current, seat))
			sent.current = {}
			return stand
		},
		send,
	}
}
