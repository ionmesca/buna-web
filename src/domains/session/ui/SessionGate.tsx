// The session gate (P1's SessionGate slot): the app's children when this person may be here; the
// splash while a saved session restores; sign-in (with the way back) when signed out; native's
// no-household recovery; onboarding for a household that hasn't started. Redirects replace history,
// so Back never returns to a page that would only redirect again.
import { useLocation, useMatches, useNavigate, useRouter } from "@tanstack/react-router"
import { lazy, type ReactNode, Suspense, useCallback, useEffect } from "react"
import { useReportTimeZone, useSessionGate } from "../data"
import { type Gate, SIGN_IN_PATH } from "../rules"
import { Splash } from "./Splash"

// The no-household recovery is rare, and its forms would put the field primitives in every first
// load (docs/decisions/2026-10-04-int-bundle.md): it loads when the gate needs it, behind the splash.
const ZeroHouseholdScreen = lazy(() =>
	import("./ZeroHouseholdScreen").then((module) => ({ default: module.ZeroHouseholdScreen })),
)

/** Where a redirecting gate sends the person; null for a gate that renders in place. */
export function redirectFor(gate: Gate): string | null {
	if (gate.kind === "signIn")
		return gate.next === "/"
			? SIGN_IN_PATH
			: `${SIGN_IN_PATH}?next=${encodeURIComponent(gate.next)}`
	if (gate.kind === "onboarding") return gate.to
	return null
}

/** Renders a gate; `go` replaces the location (router-free, for tests). */
export function GateView({
	gate,
	go,
	children,
}: {
	gate: Gate
	go(to: string): void
	children: ReactNode
}) {
	const redirect = redirectFor(gate)
	useEffect(() => {
		if (redirect) go(redirect)
	}, [redirect, go])
	if (gate.kind === "enter") return children
	if (gate.kind === "noHousehold")
		return (
			<Suspense fallback={<Splash />}>
				<ZeroHouseholdScreen go={go} />
			</Suspense>
		)
	return <Splash />
}

export function SessionGate({ children }: { children: ReactNode }) {
	const location = useLocation()
	const drawn = useMatches({ select: (matches) => matches.at(-1)?.pathname })
	const gate = useSessionGate(location.pathname, location.href, drawn)
	const go = useGo()
	useReportTimeZone(gate.kind === "enter")
	return (
		<GateView gate={gate} go={go}>
			{children}
		</GateView>
	)
}

/**
 * A router-bound `go`: replaces, never stacks, and never navigates twice. A call is dropped when the
 * router is already at (or heading to) `href`, or, with `from`, when the router has already left
 * that page. The shell re-parents a route's element while a navigation is pending, so a screen that
 * redirects on mount (sign-in, signed in already) can mount again mid-navigation; without the guard
 * its second redirect restarts the first, forever.
 */
export function useGo(from?: string): (to: string) => void {
	const router = useRouter()
	const navigate = useNavigate()
	return useCallback(
		(href: string) => {
			const latest = router.latestLocation
			if (latest.href === href) return
			if (from && latest.pathname.replace(/(.)\/$/, "$1") !== from) return
			void navigate({ href, replace: true })
		},
		[router, navigate, from],
	)
}
