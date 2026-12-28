import { useRouter } from "@tanstack/react-router"
import { useCallback } from "react"

/**
 * Whether the app is still on the page that asks: its route's id, and where the route has many pages, what
 * the address says of this one (`of`: its params and search). A page being left stays on screen,
 * and can be pressed, until the next one can draw (router.tsx): a second press of Close, or a write
 * that answers then, must not move the app again from a page it has already left.
 */
export function useStillHere(page: string, of?: Record<string, string | undefined>): () => boolean {
	const router = useRouter()
	const own = JSON.stringify(of ?? {})
	return useCallback(() => {
		const { pathname, search } = router.latestLocation
		const [, params, route] = router.getMatchedRoutes(pathname)
		const at: Record<string, unknown> = { ...search, ...params }
		return (
			route?.id === page &&
			Object.entries(JSON.parse(own) as typeof at).every(([name, value]) => at[name] === value)
		)
	}, [router, page, own])
}
