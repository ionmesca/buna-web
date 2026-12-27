// The code of the pages one press away, loaded while the page is idle: without it the page being left
// waits on the network after the press (router.tsx keeps it on screen until the next can draw).
import { useRouter } from "@tanstack/react-router"
import { useEffect } from "react"
import { useAssistant } from "@/backend"
import { whenIdle } from "./deferred"

/** Nearest first. */
const NEXT_PAGES = [
	"/plan",
	"/shopping/",
	"/library/",
	"/recipes/$recipeId/",
	"/recipes/$recipeId/cook",
	"/recipes/$recipeId/done",
	"/chat",
	"/settings/",
	"/library/collections/$collectionId",
	"/library/imports",
	"/library/activity",
	"/recipes/new",
] as const
/** Those only an install with the assistant has, and only one without. */
const ASSISTANT_PAGES: ReadonlySet<string> = new Set(["/chat", "/library/imports"])
const BY_HAND_PAGES: ReadonlySet<string> = new Set(["/recipes/new"])

/** Loads them one at a time, each in an idle moment of its own. */
export function useNextPages() {
	const router = useRouter()
	const assistant = useAssistant()
	useEffect(() => {
		let callOff = () => {}
		let live = true
		const code = async (id: (typeof NEXT_PAGES)[number]) =>
			router.loadRouteChunk(router.routesById[id])
		const load = ([id, ...rest]: readonly (typeof NEXT_PAGES)[number][]) => {
			if (!id) return
			const next = () => live && load(rest)
			callOff = whenIdle(() => void code(id).then(next, next))
		}
		load(NEXT_PAGES.filter((id) => !(assistant ? BY_HAND_PAGES : ASSISTANT_PAGES).has(id)))
		return () => {
			live = false
			callOff()
		}
	}, [router, assistant])
}
