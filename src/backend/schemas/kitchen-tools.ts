// What a recipe is made in and with (`kitchenTools` on `recipes:getById`): the tins, pans and machines
// its steps name. Read by the recipe's page and by Cook, each with its own recipe shape.
import { z } from "zod/mini"

const toolSchema = z.object({
	/** Names its picture (public/art/kitchen), so it is a plain word and nothing else. */
	key: z.string().check(z.regex(/^[a-z]+(-[a-z]+)*$/)),
	name: z.string().check(z.minLength(1)),
	size: z.catch(
		z.optional(
			z.object({
				value: z.array(z.number()).check(z.minLength(1)),
				unit: z.enum(["cm", "inch", "litre", "quart"]),
			}),
		),
		undefined,
	),
	count: z.catch(z.optional(z.number()), undefined),
	/** The recipe can't be made as written without it: a tin or a machine, never a frying pan. */
	needed: z.catch(z.boolean(), false),
	/** The steps that use it, counted from 0, in order. */
	steps: z.catch(z.array(z.number()), []),
})

export type KitchenTool = z.output<typeof toolSchema>

/** A backend without them sends nothing, and one odd tool never hides the rest. */
export const kitchenToolsSchema = z.pipe(
	z.catch(z.array(z.unknown()), []),
	z.transform((list) =>
		list.flatMap((item) => {
			const parsed = toolSchema.safeParse(item)
			return parsed.success ? [parsed.data] : []
		}),
	),
)
