import { useRouter } from "@tanstack/react-router"
import { useCallback } from "react"

/**
 * Whether the app is still on the page that asks (its route's id). A page being left stays on screen,
 * and can be pressed, until the next one can draw (router.tsx): a second press of Close, or a write
 * that answers then, must not move the app again from a page it has already left.
 */
export function useStillHere(page: string): () => boolean {
	const router = useRouter()
	return useCallback(() => {
		const [, , route] = router.getMatchedRoutes(router.latestLocation.pathname)
		return route?.id === page
	}, [router, page])
}
