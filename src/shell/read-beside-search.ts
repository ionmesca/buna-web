// What ReadBeside keeps in the address. Apart from it, because a route's search rules load with the
// app itself: beside the component they would bring the whole recipe page into the first load.
import { z } from "zod/mini"

export const readBesideSearch = {
	read: z.catch(z.optional(z.string().check(z.minLength(1), z.maxLength(120))), undefined),
	servings: z.catch(z.optional(z.coerce.number().check(z.int(), z.gte(1), z.lte(20))), undefined),
}
