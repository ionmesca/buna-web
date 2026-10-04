// Cook's fake app wrapped as React providers, for Cook's browser tests and shots: the seeded
// household on a fake clock, the catalogue's Cook and Plan actions, and acknowledgements and
// navigation collected in arrays instead of the shell's toasts and router.
import type { ReactNode } from "react"
import { ActionsProvider, createRegistry, undoRun } from "../../src/actions"
import { BackendProvider } from "../../src/backend"
import { createFakeClock, type FakeHandlers } from "../../src/backend/fake"
import { createScreenContext, ScreenContextProvider } from "../../src/context"
import { cookActions } from "../../src/domains/cook"
import { planActions } from "../../src/domains/plan"
import { createCookApp } from "./cook"

export function cookTestApp(options: { latencyMs?: number; handlers?: FakeHandlers } = {}) {
	const clock = createFakeClock()
	const registry = createRegistry([...cookActions, ...planActions, undoRun])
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
