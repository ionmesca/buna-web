// What an Activity line says (pure): "Claude" "planned 3 dinners for Thursday". A line about one dish keeps
// it apart, because its name is the way to the recipe.
import { type Day, dayLabel, daysBetween } from "@/lib/days"
import type { ActivityDish, ActivityEvent, ActivityWho } from "./types"

/** What somebody did, around the one dish it was about. */
export interface ActivityWords {
	before: string
	dish?: ActivityDish
	after?: string
}

/** Who did it; you are "You". */
export function whoName(who: ActivityWho, me: string | undefined): string {
	if (who.kind === "buna") return "Buna"
	if (who.kind === "app") return who.name ?? "An agent"
	if (who.userId !== undefined && who.userId === me) return "You"
	return who.name ?? "Someone"
}

const MEAL_NAMES: Record<string, string> = {
	breakfast: "breakfasts",
	lunch: "lunches",
	dinner: "dinners",
	snack: "snacks",
}

/** "2 dinners", "dinner"; of different meals, "3 meals". */
function meals({ count, mealType }: ActivityEvent): string {
	const many = MEAL_NAMES[mealType ?? ""]
	if (count === 1) return many && mealType ? mealType : "a meal"
	return `${count} ${many ?? "meals"}`
}

const recipes = ({ count }: ActivityEvent) => (count === 1 ? "a recipe" : `${count} recipes`)
const dishes = ({ count }: ActivityEvent) => (count === 1 ? "a dish" : `${count} dishes`)

/** "Tomorrow" begins a title; in a sentence it is "tomorrow". Weekdays keep their capital. */
const inSentence = (label: string) =>
	/^(Today|Tomorrow|Yesterday)$/.test(label) ? label.toLowerCase() : label

const on = (word: string, event: ActivityEvent, today: Day) =>
	event.date ? ` ${word} ${inSentence(dayLabel(event.date, today))}` : ""

/** The dish by itself, two by their names, more by how many. */
function about(
	verb: string,
	event: ActivityEvent,
	many: (event: ActivityEvent) => string,
	after = "",
): ActivityWords {
	const [first, second, third] = event.dishes
	if (first && !second && event.count === 1) return { before: `${verb} `, dish: first, after }
	const pair = first && second && !third && event.count <= 2 && first.title !== second.title
	return { before: `${verb} ${pair ? `${first.title} and ${second.title}` : many(event)}${after}` }
}

const AND = new Intl.ListFormat("en-GB", { type: "conjunction" })

/** "oat milk and lemons", "6 things". */
function things({ names, count }: ActivityEvent): string {
	if (names.length > 0 && names.length === count && count <= 3) return AND.format(names)
	return count === 1 ? "something" : `${count} things`
}

function swap(event: ActivityEvent, today: Day): ActivityWords {
	const { was, date } = event
	if (!was || event.count !== 1) return about("swapped", event, meals)
	// "Thursday's Fish tacos"; a day further away is a date, and has no such form.
	const near = date !== undefined && Math.abs(daysBetween(today, date)) < 7
	const whose = near ? `${inSentence(dayLabel(date, today))}'s ` : ""
	return about(`swapped ${whose}${was} for`, event, dishes)
}

const collections = ({ names, count }: ActivityEvent) =>
	names.length === count && count === 1
		? `the collection ${names[0]}`
		: count === 1
			? "a collection"
			: `${count} collections`

export function activityWords(event: ActivityEvent, today: Day): ActivityWords {
	switch (event.what) {
		case "planned":
			return about("planned", event, meals, on("for", event, today))
		case "swapped":
			return swap(event, today)
		case "moved":
			return about("moved", event, meals, on("to", event, today))
		case "cleared":
			return about("took", event, meals, " off the plan")
		case "confirmed":
			return about("kept", event, meals, on("for", event, today))
		case "skipped":
			return about("skipped", event, meals)
		case "cooked":
			return about("cooked", event, dishes)
		case "loved":
			return about("loved", event, dishes)
		case "saved":
			return about("saved", event, recipes)
		case "edited":
			return about("edited", event, recipes)
		case "deletedRecipe":
			return about("archived", event, recipes)
		case "filed":
			return about("added", event, recipes, ` to ${event.collection ?? "a collection"}`)
		case "createdCollection":
			return { before: `made ${collections(event)}` }
		case "deletedCollection":
			return { before: `deleted ${collections(event)}` }
		case "listed":
			return { before: `put ${things(event)} on the list` }
		case "unlisted":
			return { before: `took ${things(event)} off the list` }
		case "ticked":
			return { before: `ticked off ${things(event)}` }
		case "stocked":
			return { before: `put ${things(event)} in the pantry` }
		case "unstocked":
			return { before: `took ${things(event)} out of the pantry` }
		case "setUpKitchen":
			return {
				before: `set up the kitchen${event.count > 0 ? ` and planned ${meals(event)}` : ""}`,
			}
		case "changedHousehold":
			return { before: `changed ${things(event)}` }
	}
}
