// Edge parse for the `kitchen:*` reads: who eats here and what is known about them, and the dishes a new kitchen
// chooses its first dinners from. Loose: unknown fields pass, missing optional ones default.
import { z } from "zod/mini"

const agentSchema = z.looseObject({ key: z.string(), name: z.string() })

const personSchema = z.looseObject({
	key: z.string(),
	name: z.string(),
	/** The signed-in person. */
	you: z.optional(z.boolean()),
	/** An animal or a face of Buna's (public/art/people). */
	picture: z.string(),
	cantEat: z._default(z.array(z.string()), []),
	/** Rules in somebody's own words: shown as they are, and taken away by exactly these words. */
	rules: z._default(z.array(z.string()), []),
})

/** `kitchen:get`. The signed-in person is always the first of `people`, also in an empty kitchen. */
export const kitchenSchema = z.looseObject({
	state: z.enum(["empty", "started", "ready"]),
	by: z._default(z.nullable(agentSchema), null),
	people: z._default(z.array(personSchema), []),
	householdCantEat: z._default(z.array(z.string()), []),
	/** Rules about everybody, or somebody without a card, in somebody's own words. */
	householdRules: z._default(z.array(z.string()), []),
	likes: z._default(
		z.array(
			z.looseObject({
				key: z.string(),
				label: z.string(),
				cutoutUrl: z.nullish(z.string()),
				imageUrl: z.nullish(z.string()),
			}),
		),
		[],
	),
	dislikes: z._default(z.array(z.looseObject({ key: z.string(), label: z.string() })), []),
	guesses: z._default(z.array(z.looseObject({ key: z.string(), text: z.string() })), []),
	/** What of all these rules Buna can't fully look for in a recipe, as it stands in them. It may still warn. */
	notLookedFor: z._default(z.array(z.looseObject({ who: z.string(), what: z.string() })), []),
	/** What an agent only assumed somebody can't eat: a question until somebody answers it. */
	assumedAllergies: z._default(z.array(z.looseObject({ who: z.string(), what: z.string() })), []),
})

export type Kitchen = z.output<typeof kitchenSchema>
export type KitchenPerson = z.output<typeof personSchema>

const boardDishSchema = z.looseObject({
	key: z.string(),
	title: z.string(),
	minutes: z._default(z.nullable(z.number()), null),
	cutoutUrl: z._default(z.nullable(z.string()), null),
	imageUrl: z._default(z.nullable(z.string()), null),
	/** The agent this dinner was already planned with. */
	plannedBy: z.optional(agentSchema),
	/** What in such a dinner somebody can't eat. Without a name it goes for everybody. */
	clashes: z._default(
		z.array(z.looseObject({ person: z.optional(z.string()), allergy: z.string() })),
		[],
	),
})

/** `kitchen:board`: what the agent brought along first. */
export const boardSchema = z.looseObject({
	/** False while the dishes still have to be chosen for what they can't eat now. */
	prepared: z._default(z.boolean(), true),
	dishes: z._default(z.array(boardDishSchema), []),
	/** What somebody can't eat, but the dishes can't be searched for: any of them may hold it. */
	unchecked: z._default(z.array(z.string()), []),
})

export type Board = z.output<typeof boardSchema>

export type BoardDish = z.output<typeof boardDishSchema>
