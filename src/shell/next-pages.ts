// The code of the pages one press away, loaded while the page is idle: without it the page being left
// waits on the network after the press (router.tsx keeps it on screen until the next can draw).
import { useRouter } from "@tanstack/react-router"
import { useEffect } from "react"
import { useAssistant } from "@/backend"
import { whenIdle } from "./deferred"

/** Nearest first: the rooms and a recipe together, for a room is drawn ahead once its code is here
 *  (kept-ahead.ts), then the others one at a time. */
const NEXT_PAGES = [
	["/plan", "/shopping/", "/library/", "/recipes/$recipeId/"],
	["/recipes/$recipeId/cook"],
	["/recipes/$recipeId/done"],
	["/chat"],
	["/settings/"],
	["/library/collections/$collectionId"],
	["/library/imports"],
	["/library/activity"],
	["/recipes/new"],
] as const
type Page = (typeof NEXT_PAGES)[number][number]
/** Those only an install with the assistant has, and only one without. */
const ASSISTANT_PAGES: ReadonlySet<Page> = new Set(["/chat", "/library/imports"] as const)
const BY_HAND_PAGES: ReadonlySet<Page> = new Set(["/recipes/new"] as const)

/** Loads them, each in an idle moment of its own. */
export function useNextPages() {
	const router = useRouter()
	const assistant = useAssistant()
	useEffect(() => {
		let callOff = () => {}
		let live = true
		const missing = assistant ? BY_HAND_PAGES : ASSISTANT_PAGES
		const code = async (id: Page) =>
			missing.has(id) ? undefined : router.loadRouteChunk(router.routesById[id])
		const load = ([pages, ...rest]: readonly (readonly Page[])[]) => {
			if (!pages) return
			const next = () => live && load(rest)
			callOff = whenIdle(() => void Promise.allSettled(pages.map(code)).then(next))
		}
		load(NEXT_PAGES)
		return () => {
			live = false
			callOff()
		}
	}, [router, assistant])
}
