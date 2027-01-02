// What Chat opens with (pure): the next dinner, and three things to ask about it. Somebody who has never
// asked anything finds out first what there is to ask.
import type { IconName } from "@/design-system/icons/Icon"
import { addDays, dayOf } from "@/lib/days"
import { LATE_HOUR } from "@/lib/dinner"
import type { Dish } from "./dishes"

interface Ask {
	says: string
	icon: IconName
}

export interface Opening {
	title: string
	dish?: Dish
	asks: Ask[]
}

const WHAT: Ask = { says: "What can you do?", icon: "chatDots" }
const PLAN: Ask = { says: "Plan the next three days", icon: "plan" }

export function openingOf(dishes: readonly Dish[], now: number, asked: boolean): Opening {
	const today = dayOf(now)
	const dinner = (day: string) =>
		dishes.filter(({ date, mealType }) => date === day && mealType === "dinner")
	const isToCook = ({ status }: Dish) => status !== "cooked" && status !== "skipped"
	const isLate = new Date(now).getHours() >= LATE_HOUR
	const tonight = dinner(today)
	// A dinner of several dishes is not over with the first of them.
	const eaten = tonight.some(({ status }) => status === "cooked") && !tonight.some(isToCook)
	const over = isLate || eaten
	const day = over ? "tomorrow" : "tonight"
	const dish = (over ? dinner(addDays(today, 1)) : tonight).find(isToCook)
	const [first, second]: [Ask, Ask] = dish
		? [
				{ says: `Something else ${day}`, icon: "swap" },
				{ says: `What's missing for ${day}?`, icon: "shopping" },
			]
		: [
				{ says: "What can I make with what's at home?", icon: "pantry" },
				{ says: `Something quick for ${day}`, icon: "timer" },
			]
	return {
		title: dish
			? `${dish.title} ${day}${dish.status === "proposed" ? "?" : ""}`
			: "What's for dinner?",
		...(dish ? { dish } : {}),
		asks: asked ? [first, second, PLAN] : [WHAT, first, PLAN],
	}
}
