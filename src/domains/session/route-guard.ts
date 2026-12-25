// Session admission before lazy route loading. The rendered SessionGate still owns membership and
// onboarding; this guard only restores the session and keeps signed-out visitors out of room chunks.
import { redirect } from "@tanstack/react-router"
import type { AuthPort, Session } from "@/backend"
import { gateFor, sessionState } from "./rules"
import { redirectFor } from "./ui/SessionGate"

export { Splash } from "./ui/Splash"

export interface SessionRouteContext {
	auth: AuthPort | undefined
}

function restoredSession(auth: AuthPort, signal: AbortSignal): Promise<Session> {
	return new Promise((resolve, reject) => {
		let stop = () => {}
		const cleanup = () => {
			stop()
			signal.removeEventListener("abort", abort)
		}
		const abort = () => {
			cleanup()
			reject(new DOMException("Navigation cancelled", "AbortError"))
		}
		const read = () => {
			const session = auth.getSnapshot()
			if (session.status === "loading") return
			cleanup()
			resolve(session)
		}
		signal.addEventListener("abort", abort, { once: true })
		stop = auth.subscribe(read)
		// subscribe can answer synchronously, before it returns its cleanup.
		if (signal.aborted) abort()
		else read()
	})
}

export async function guardSession(
	auth: AuthPort | undefined,
	location: { pathname: string; href: string },
	signal: AbortSignal,
): Promise<void> {
	if (!auth) throw new Error("The session is not ready")
	const gate = (session: Session) =>
		gateFor({
			path: location.pathname,
			href: location.href,
			session: sessionState(session),
			households: "unknown",
			onboarding: "unknown",
		})
	const current = gate(auth.getSnapshot())
	// Public pages can load during session restoration, including owner claim and shared lists.
	const admitted = current.kind === "wait" ? gate(await restoredSession(auth, signal)) : current
	const to = redirectFor(admitted)
	if (to) throw redirect({ href: to, replace: true })
}
