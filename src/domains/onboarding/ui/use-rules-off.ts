// Rules in somebody's own words that are tapped off where Buna asks what they can't eat. The kitchen can't be
// told to write one down again word for word, so they only go once the page is left: until then a second tap
// has changed nothing. A rule that is lost on the way out stays, never the other way round.
import { useState } from "react"
import type { KitchenPerson } from "../data"
import { EVERYONE, seatKey, toggled } from "../rules"
import { type Given, holdersOf, idOf, personOf, sharedRules } from "../table"
import { useChanges } from "./changes"
import { useOnLeaving } from "./NameField"

type Off = Readonly<Record<string, readonly string[]>>

export function useRulesOff(seats: readonly KitchenPerson[], given: Given) {
	const { changePerson } = useChanges()
	const [off, setOff] = useState<Off>({})
	const offOf = (seat: KitchenPerson) => off[idOf(seat)] ?? []
	const isOn = (seat: KitchenPerson, rule: string) => !offOf(seat).includes(rule)
	const about = (who: string) => {
		const seat = personOf(seats, who)
		return who === EVERYONE ? seats : seat ? [seat] : []
	}
	const goneOf = (who: string) =>
		sharedRules(about(who)).filter((rule) => !about(who).every((seat) => isOn(seat, rule)))
	const put = (holders: readonly KitchenPerson[], next: (had: readonly string[]) => string[]) =>
		setOff((now) => ({
			...now,
			...Object.fromEntries(holders.map((seat) => [idOf(seat), next(now[idOf(seat)] ?? [])])),
		}))
	const send = () => {
		for (const seat of seats) {
			const removeRules = seat.rules.filter((rule) => !isOn(seat, rule))
			if (removeRules.length > 0) changePerson(idOf(seat), { removeRules })
		}
		setOff({})
	}
	useOnLeaving(send)
	return {
		/** Everyone, each without what was tapped off. */
		seats: seats.map((seat) => ({ ...seat, rules: seat.rules.filter((rule) => isOn(seat, rule)) })),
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
		/** Typed once more, it holds. */
		typed: (who: string, foods: readonly string[]) => {
			const again = foods.map(seatKey)
			put(about(who), (had) => had.filter((rule) => !again.includes(seatKey(rule))))
		},
		send,
	}
}
