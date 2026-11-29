// The composition root's providers (Lead-owned after G0; not wired into main.tsx by P0.3). Boot:
// read the runtime config, build the backend runtime, then render <AppProviders> with the shell's
// hosts (confirm dialog, acknowledgements, router navigate, Chat-mounted flag). Missing config
// renders Setup instead (ADR 0003).
import type { ReactNode } from "react"
import {
	type AckSink,
	ActionsProvider,
	type ConfirmRequest,
	createRunner,
	type Runner,
	type UpdatedRun,
} from "@/actions"
import {
	BackendProvider,
	type BackendRuntime,
	type BunaConfig,
	createBackendRuntime,
	memoryFor,
	runtimeConfig,
} from "@/backend"
import { createScreenContext, ScreenContextProvider, type ScreenContextStore } from "@/context"
import { registry } from "./catalog"

export type Boot =
	| { status: "setup"; missing: Extract<BunaConfig, { status: "missing" }>["missing"] }
	| { status: "ready"; runtime: BackendRuntime }
	| { status: "failed"; message: string }

interface BootDeps {
	config(): BunaConfig
	create(config: Exclude<BunaConfig, { status: "missing" }>): Promise<BackendRuntime>
}

/** Never a blank page: missing config opens Setup, and a backend that won't start says so. */
export async function boot(
	deps: BootDeps = { config: runtimeConfig, create: createBackendRuntime },
): Promise<Boot> {
	const config = deps.config()
	if (config.status === "missing") return { status: "setup", missing: config.missing }
	try {
		return { status: "ready", runtime: await deps.create(config) }
	} catch (error) {
		return { status: "failed", message: error instanceof Error ? error.message : String(error) }
	}
}

/** What the shell supplies to the runner. */
export interface ShellHosts {
	confirm(request: ConfirmRequest): Promise<boolean>
	acks: AckSink
	navigate(to: string): void
	chatMounted(): boolean
	updated(run: UpdatedRun): boolean
}

export function createAppRunner(
	runtime: BackendRuntime,
	screen: ScreenContextStore,
	hosts: ShellHosts,
): Runner {
	const runner = createRunner({
		registry,
		client: runtime.client,
		screen,
		clock: runtime.clock,
		live: memoryFor(runtime).settled,
		...hosts,
	})
	// Playwright's door, in dev and e2e builds only; the production build drops this import.
	if (import.meta.env.DEV || import.meta.env.VITE_E2E === "1")
		void import("@/actions/test-hook").then(({ installTestHook }) =>
			installTestHook(window as unknown as Record<string, unknown>, runner),
		)
	return runner
}

export function AppProviders({
	runtime,
	runner,
	screen,
	children,
}: {
	runtime: BackendRuntime
	runner: Runner
	screen: ScreenContextStore
	children: ReactNode
}) {
	return (
		<BackendProvider runtime={runtime}>
			<ScreenContextProvider store={screen}>
				<ActionsProvider runner={runner}>{children}</ActionsProvider>
			</ScreenContextProvider>
		</BackendProvider>
	)
}

export { createScreenContext }
