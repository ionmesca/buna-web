// The session gate (P1's SessionGate slot): the app's children when this person may be here; the
// splash while a saved session restores; sign-in (with the way back) when signed out; native's
// no-household recovery; onboarding for a household that hasn't started. Redirects replace history,
// so Back never returns to a page that would only redirect again.
import { useLocation, useNavigate } from "@tanstack/react-router"
import { type ReactNode, useCallback, useEffect } from "react"
import { useSessionGate } from "../data"
import { type Gate, SIGN_IN_PATH } from "../rules"
import { Splash } from "./Splash"
import { ZeroHouseholdScreen } from "./ZeroHouseholdScreen"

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
	if (gate.kind === "noHousehold") return <ZeroHouseholdScreen go={go} />
	return <Splash />
}

export function SessionGate({ children }: { children: ReactNode }) {
	const location = useLocation()
	const navigate = useNavigate()
	const gate = useSessionGate(location.pathname, location.href)
	const go = useCallback((href: string) => void navigate({ href, replace: true }), [navigate])
	return (
		<GateView gate={gate} go={go}>
			{children}
		</GateView>
	)
}

/** A router-bound `go` for the session screens' route files: replaces, never stacks. */
export function useGo(): (to: string) => void {
	const navigate = useNavigate()
	return useCallback((href: string) => void navigate({ href, replace: true }), [navigate])
}
