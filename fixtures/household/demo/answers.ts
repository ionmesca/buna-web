// What the demo's Buna answers to the questions Chat opens with: dinners out of this Library, for evenings
// that are free, each with its changes, so Use and Undo do what they say. Anything else is `demoReply`'s.
import type { ChatAbout } from "../../../src/backend/chat-about"
import type { FakeDb } from "../../../src/backend/fake"
import { addDays, dayOf } from "../../../src/lib/days"
import { demoReply, type ScriptedReply } from "../chat"

const QUICK = ["Shakshuka", "Crispy tofu bowl", "Greek salad"]
const IDEAS = ["Shakshuka", "Tomato and bread soup", "Red lentil dal", "Crispy tofu bowl"]
const WHY: Record<string, string> = {
	Shakshuka: "Eggs, tomatoes and twenty minutes.",
	"Crispy tofu bowl": "Nothing heavy after the weekend.",
	"Greek salad": "No cooking at all.",
	"Tomato and bread soup": "It uses up the bread.",
	"Red lentil dal": "Mia had seconds last time.",
}

export function demoAnswers(db: FakeDb, now: () => number) {
	const recipe = (title: string) => db.all("recipes").find((row) => row.title === title)
	const dinners = () =>
		db.all("mealSlots").filter((row) => row.mealType === "dinner" && row.deletedAt === undefined)

	function ideas(titles: string[], date: string): ScriptedReply["results"] {
		return titles.flatMap((title) => {
			const found = recipe(title)
			if (!found) return []
			const shown = { title, recipeId: found._id, recipeSlug: found.slug, reason: WHY[title] }
			const recommendationId = db.insert("agentRecommendations", {
				...shown,
				householdId: found.householdId,
				intendedDate: date,
				intendedMealType: "dinner",
				imageUrl: found.imageUrl,
				status: "recommended",
				ts: now(),
			})
			return [
				{
					...shown,
					id: recommendationId,
					kind: "recipe_recommendation",
					state: "recommended",
					imageUrl: found.imageUrl,
					date,
					mealType: "dinner",
					allowedActions: ["inspect", "accept"],
					actions: [
						{
							id: "accept",
							kind: "accept",
							label: "Use",
							mutation: "agent/proposals:acceptRecommendation",
							args: { recommendationId },
						},
					],
				},
			]
		})
	}

	function threeDinners(): ScriptedReply {
		const planned = dinners()
		const today = dayOf(now())
		const evenings = Array.from({ length: 21 }, (_, ahead) => addDays(today, ahead + 1))
		const free = evenings.filter((day) => !planned.some(({ date }) => date === day)).slice(0, 3)
		const titles = [...IDEAS, ...QUICK].filter(
			(title, at, all) =>
				all.indexOf(title) === at &&
				recipe(title) &&
				!planned.some((slot) => slot.title === title && String(slot.date) >= today),
		)
		return {
			reply: "Your next three free evenings have a dinner, and nothing comes twice.",
			changes: [
				...free.flatMap((date, at) => {
					const title = titles[at]
					if (!title) return []
					const imageUrl = recipe(title)?.imageUrl
					const dinner = { date, mealType: "dinner", recipeTitle: title, imageUrl }
					return [{ kind: "plan_slot", operation: "add", status: "accepted", ...dinner }]
				}),
			],
		}
	}

	return (message: string, withPhoto: boolean, about?: ChatAbout): ScriptedReply => {
		const asked = message.toLowerCase()
		const today = dayOf(now())
		const day = /tomorrow/.test(asked) ? addDays(today, 1) : today
		if (about || withPhoto) return demoReply(message, withPhoto, about)
		if (/three/.test(asked)) return threeDinners()
		if (/missing/.test(asked))
			return { reply: "Only what is on your shopping list. Everything else is at home." }
		if (/quick/.test(asked))
			return { reply: "All three are on the table in half an hour.", results: ideas(QUICK, day) }
		if (/something else|ideas|make with/.test(asked))
			return { reply: "You have most of what these need.", results: ideas(IDEAS, day) }
		return demoReply(message)
	}
}
