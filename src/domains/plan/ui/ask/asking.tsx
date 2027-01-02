// What the Plan asks for, shared by every place it asks in: the evening that has no dinner yet, what is on the
// household's plate already, and where its people are among the dishes on offer, so that the ask goes on where
// it was when it moves to the next evening.
import { createContext, type ReactNode, useContext, useMemo, useState } from "react"
import { useClosedWhenHidden } from "@/design-system/when-hidden"
import type { Day } from "@/lib/days"
import { askedEvening, nextUp } from "../../asked"
import { useLate } from "../../data"
import type { Evening } from "../../evenings"
import type { Plate } from "../../offer"
import type { PlanMeal } from "../../rows"
import { keepAfter } from "../../rules"
import { useOnePress } from "../Allergy"

export interface Spot {
	/** The dish in the middle; none in the last place, which is for something else. */
	key?: string | undefined
	index: number
	/** The side it came from: the right (1) or the left (-1). */
	way?: 1 | -1
}

export interface Asking {
	/** The evening to ask for; none with enough ahead, or while the list is filtered. */
	day?: Day
	/** There is no day to look back on: this is their first dinner here, or their first few. */
	newcomer: boolean
	plate: Plate
	/** The dinners they loved last, by name. */
	loved: string[]
	/** Something has been cooked here, or there are days to look back on. */
	cooked: boolean
	/** What the list's green button is for. */
	next: ReturnType<typeof nextUp>
	spot: Spot
	setSpot(spot: Spot): void
	/** The evening in the card beside the list, as somebody chose it. */
	chosen: Day | null
	choose(day: Day): void
	/** The evening that got its dinner here last, since the Plan was opened. */
	filled: Day | null
	/** This evening gets its dinner: once it has it, the ask goes on to the next. */
	fill(day: Day): void
	/** Its row lights. */
	light(day: Day): void
	/** How often one has. */
	lit: number
	/** The next evening's button has come under the finger that pressed the one before. */
	press: ReturnType<typeof useOnePress>
}

const Context = createContext<Asking | null>(null)

export function useAsking(): Asking {
	const asking = useContext(Context)
	if (!asking) throw new Error("useAsking needs <AskingProvider> above it")
	return asking
}

/** The list goes on to ask for the next evening, and brings that into sight: the row that has just got its
 *  dinner is over it. */
export function useAskFollows(): boolean {
	const asking = useContext(Context)
	return Boolean(asking?.filled && asking.day)
}

const LOVED = 2

const lovedOf = (past: readonly PlanMeal[]) =>
	[...new Set(past.flatMap((meal) => (meal.sentiment === "up" ? [meal.title] : [])))].slice(
		0,
		LOVED,
	)

/** What the Plan's screen knows of its meals (screen-state.ts). */
interface Known {
	rows: readonly PlanMeal[]
	past: readonly PlanMeal[]
	nights: readonly Evening[]
	filters: readonly unknown[]
	loaded: boolean
	remembered: boolean
	newcomer: boolean
}

export function AskingProvider({
	meals,
	today,
	onFilled,
	children,
}: {
	meals: Known
	today: Day
	onFilled(day: Day): void
	children: ReactNode
}) {
	const late = useLate()
	const [spot, setSpot] = useState<Spot>({ index: 0 })
	const [chosen, setChosen] = useState<Day | null>(null)
	const [filled, setFilled] = useState<Asking["filled"]>(null)
	useClosedWhenHidden(setFilled, null)
	const [lit, setLit] = useState(0)
	const { rows, past, nights, filters, newcomer } = meals
	const known = meals.loaded && meals.remembered
	const day = known && !filters.length ? askedEvening(nights, late) : undefined
	// The live plan can have the dinner before the answer to the press is here: the next evening is held then, too.
	// The first one that is asked for is not.
	const [asked, setAsked] = useState({ day, turn: 0 })
	if (day && day !== asked.day) setAsked({ day, turn: asked.day ? asked.turn + 1 : 0 })
	const press = useOnePress(`${lit} ${asked.turn}`)
	const plate = useMemo(() => ({ today, ahead: rows, past }), [today, rows, past])
	const asking = useMemo<Asking>(
		() => ({
			day,
			newcomer,
			plate,
			loved: lovedOf([...rows, ...past]),
			cooked: !newcomer || rows.some((row) => row.status === "cooked"),
			next: nextUp(nights, keepAfter(rows) !== undefined),
			spot,
			setSpot,
			chosen,
			choose: (day) => {
				setChosen(day)
				setFilled(null)
			},
			filled,
			fill: (day) => {
				setChosen(null)
				setFilled(day)
			},
			lit,
			press,
			light: (day) => {
				onFilled(day)
				setLit((n) => n + 1)
			},
		}),
		[day, nights, newcomer, plate, rows, past, spot, chosen, filled, lit, press, onFilled],
	)
	return <Context.Provider value={asking}>{children}</Context.Provider>
}
