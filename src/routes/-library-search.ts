import { z } from "zod/mini"
import { readBesideSearch } from "@/shell/read-beside-search"

// /library?tab=collections&view=list&q=&tags=&cuisines=&time=&evening=&food=&sheet=import|collection&review=<job>&read=<recipe>&servings= (S5).
// Defaults are stripped.
const words = z.catch(
	z.optional(z.array(z.string().check(z.maxLength(80))).check(z.maxLength(30))),
	undefined,
)
export const librarySearch = z.object({
	tab: z.catch(z.optional(z.enum(["collections"])), undefined),
	view: z.catch(z.optional(z.enum(["grid", "list"])), undefined),
	q: z.catch(z.optional(z.string().check(z.maxLength(200))), undefined),
	tags: words,
	cuisines: words,
	time: z.catch(
		z.optional(z.array(z.number().check(z.int(), z.gte(1), z.lte(600))).check(z.maxLength(4))),
		undefined,
	),
	evening: z.catch(z.optional(z.boolean()), undefined),
	// An old link names one (`food=fish`).
	food: z.catch(
		z.optional(
			z.union([
				z.array(z.string().check(z.maxLength(20))).check(z.maxLength(20)),
				z.pipe(
					z.string().check(z.maxLength(20)),
					z.transform((food): string[] => [food]),
				),
			]),
		),
		undefined,
	),
	sheet: z.catch(z.optional(z.enum(["import", "collection"])), undefined),
	review: z.catch(z.optional(z.string().check(z.maxLength(64))), undefined),
	...readBesideSearch,
})
export type LibrarySearch = z.output<typeof librarySearch>
