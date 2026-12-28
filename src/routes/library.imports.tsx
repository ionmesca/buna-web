import { createFileRoute, redirect } from "@tanstack/react-router"
import { z } from "zod/mini"

// /library/imports?review=<job>: the address of a page that is now Add a recipe, beside the Library or over
// it. Kept for the links that are out there (a message about an import, onboarding).
const search = z.object({
	review: z.catch(z.optional(z.string().check(z.maxLength(64))), undefined),
})

export const Route = createFileRoute("/library/imports")({
	validateSearch: search,
	beforeLoad: ({ search: { review } }) => {
		throw redirect({
			to: "/library",
			search: review ? { review } : { sheet: "import" },
			replace: true,
		})
	},
})
