// React access to the runner. The composition root (src/app/providers.tsx) creates one runner and
// wraps the app in <ActionsProvider>; screens call `useRunAction("toggle_shopping_item")` and never
// import a mutation.
import { createContext, type ReactNode, useCallback, useContext, useState } from "react"
import type { ActionResult, ActionSource } from "./define"
import type { Runner, RunOptions } from "./runner"

const RunnerContext = createContext<Runner | null>(null)

export function ActionsProvider({ runner, children }: { runner: Runner; children: ReactNode }) {
	return <RunnerContext.Provider value={runner}>{children}</RunnerContext.Provider>
}

export function useRunner(): Runner {
	const runner = useContext(RunnerContext)
	if (!runner) throw new Error("useRunner needs <ActionsProvider> above it")
	return runner
}

export type RunAction = (
	input: unknown,
	options?: Pick<RunOptions, "signal" | "failureShown" | "shownIn" | "operationId"> & {
		source?: ActionSource
	},
) => Promise<ActionResult>

/**
 * Runs one action by name, as `source` (default "pointer"). `pending` is true while a run is in
 * flight, for disabling a button; optimistic actions do not need it. A run that asks first is not in
 * flight while its question is up.
 */
export function useRunAction(name: string, source: ActionSource = "pointer") {
	const runner = useRunner()
	const [inFlight, setInFlight] = useState(0)
	const run: RunAction = useCallback(
		async (input, options) => {
			let started = false
			try {
				return await runner.run(name, input, {
					source: options?.source ?? source,
					signal: options?.signal,
					failureShown: options?.failureShown,
					shownIn: options?.shownIn,
					operationId: options?.operationId,
					onStart: () => {
						started = true
						setInFlight((n) => n + 1)
					},
				})
			} finally {
				if (started) setInFlight((n) => n - 1)
			}
		},
		[runner, name, source],
	)
	return { run, pending: inFlight > 0 }
}
