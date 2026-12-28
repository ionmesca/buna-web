// What this household likes and doesn't, for the fake `kitchen:*`: a chosen dish teaches its kind, and people
// add anything else in their own words. Something they can't eat has its own place, so it is turned away.
import type { FakeDoc } from "../db"
import { fakeDomainError } from "../domain-error"
import type { FakeContext } from "../live-queries"
import { recordChange } from "./change-log"
import { same } from "./kitchen-people"

type Kind = "like" | "dislike" | "guess"

export const habits = (ctx: FakeContext, kind: Kind) =>
	ctx.db.all("kitchenHabits").filter((row) => row.kind === kind && !row.droppedAt)

/** Known from now on, also when it was dropped, only guessed, or said the other way round before. */
export function learn(
	ctx: FakeContext,
	runId: string,
	taste: { kind: "like" | "dislike"; text: string; cutoutUrl?: unknown },
) {
	const known = ctx.db.all("kitchenHabits").find((row) => same(String(row.text), taste.text))
	if (!known) {
		const id = ctx.db.insert("kitchenHabits", taste)
		recordChange(ctx, runId, id, { droppedAt: ctx.now() })
	} else if (known.droppedAt || known.kind !== taste.kind) {
		recordChange(ctx, runId, known._id, { droppedAt: known.droppedAt, kind: known.kind })
		ctx.db.patch(known._id, { droppedAt: undefined, kind: taste.kind })
	}
}

const ALLERGY =
	/allerg|intoleran|anaphyla|coeliac|celiac|\b(can ?not|can['’]?t) (eat|have)\b|\b(vegan|vegetarian|pescatarian|halal|kosher)\b|[- ]free\b/i
/** Free of something nobody eats. */
const EASY = /\b(hassle|fuss|stress|mess)[- ]free\b/gi
/** "No mushrooms" is one they don't like, wherever it was typed. */
const DISLIKE = /^(no|not|never|hates?|dislikes?|don['’]?t like) /i

export function addTastes(
	ctx: FakeContext,
	runId: string,
	{ likes = [], dislikes = [] }: { likes?: string[]; dislikes?: string[] },
) {
	const allergy = [...likes, ...dislikes].find((text) => ALLERGY.test(text.replace(EASY, "")))
	if (allergy)
		throw fakeDomainError(
			"invalid_request",
			`"${allergy}" sounds like something someone can't eat. Add it there instead.`,
		)
	for (const text of likes)
		learn(ctx, runId, { kind: DISLIKE.test(text) ? "dislike" : "like", text: text.trim() })
	for (const text of dislikes) learn(ctx, runId, { kind: "dislike", text: text.trim() })
}

const words = (text: string) => text.toLowerCase().match(/\p{L}{3,}/gu) ?? []

/** The dishes they said they like first, and none of what they said they don't. */
export function byTaste(ctx: FakeContext, dishes: readonly FakeDoc[]): FakeDoc[] {
	const said = (kind: Kind) => habits(ctx, kind).flatMap((row) => words(String(row.text)))
	const textOf = ({ title, kind, cuisine, tags, ingredients }: FakeDoc) =>
		words(JSON.stringify([title, kind, cuisine, tags, ingredients]))
	const [liked, disliked] = [said("like"), said("dislike")]
	const has = (dish: FakeDoc, foods: string[]) => {
		const text = textOf(dish)
		return foods.filter((food) => text.some((word) => word.startsWith(food.replace(/s$/, ""))))
			.length
	}
	return dishes
		.filter((dish) => has(dish, disliked) === 0)
		.map((dish) => ({ dish, score: has(dish, liked) }))
		.sort((a, b) => b.score - a.score)
		.map(({ dish }) => dish)
}
