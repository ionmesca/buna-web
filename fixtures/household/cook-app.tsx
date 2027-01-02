// Cook's fake app wrapped as React providers, for Cook's browser tests and shots: the seeded
// household on a fake clock, the catalogue's Cook and Plan actions, and acknowledgements and
// navigation collected in arrays instead of the shell's toasts and router.
import type { ReactNode } from "react"
import { ActionsProvider, createRegistry, undoRun } from "../../src/actions"
import { BackendProvider } from "../../src/backend"
import { createFakeClock } from "../../src/backend/fake"
import { createScreenContext, ScreenContextProvider } from "../../src/context"
import { chatActions } from "../../src/domains/chat"
import { cookActions } from "../../src/domains/cook"
import { planActions } from "../../src/domains/plan"
import { createCookApp } from "./cook"

export function cookTestApp(options: Partial<Parameters<typeof createCookApp>[0]> = {}) {
	// Today's time, not the fixed fake date: finishing a planned dish reads the meal in a window
	// around the device's real day (finish-cooking.ts), so a fixed date ran out of that window 45
	// days later (CookScreen tests went red on 2026-11-20). The clock still only moves when told.
	const clock = createFakeClock(Date.now())
	const registry = createRegistry([...cookActions, ...planActions, ...chatActions, undoRun])
	const app = createCookApp({ clock, registry, ...options })
	const screen = createScreenContext()
	function Providers({ children }: { children: ReactNode }) {
		return (
			<BackendProvider runtime={app.runtime}>
				<ScreenContextProvider store={screen}>
					<ActionsProvider runner={app.runner}>{children}</ActionsProvider>
				</ScreenContextProvider>
			</BackendProvider>
		)
	}
	return { ...app, clock, Providers }
}

export type CookTestApp = ReturnType<typeof cookTestApp>
