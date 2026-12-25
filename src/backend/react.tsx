// React access to the backend. <BackendProvider> takes the runtime the factory built; screens read
// through domain `data.ts` hooks built on `useBackendQuery`, never through Convex hooks. Each hook
// wraps a framework-free observer from query.ts / pages.ts in useSyncExternalStore.
import { ConvexBetterAuthProvider } from "@convex-dev/better-auth/react"
import { createContext, type ReactNode, useContext, useMemo, useSyncExternalStore } from "react"
import type { Session } from "./auth"
import { memoryFor } from "./memory"
import { observePages, type Paged, type PagedSpec } from "./pages"
import {
	type Connection,
	type Hold,
	type Loadable,
	observeQuery,
	prewarmQuery,
	type QuerySpec,
	specKey,
} from "./query"
import type { BackendRuntime } from "./runtime"

const RuntimeContext = createContext<BackendRuntime | null>(null)

/** What keeps reads below live once their screen stops watching (none: they stop at once). */
const HoldContext = createContext<Hold | undefined>(undefined)

/**
 * For a screen that is kept while hidden (shell/kept.tsx): its reads follow `hold` (`timedHold`), so
 * showing it again finds them current instead of asking the backend again.
 */
export function HoldReads({ hold, children }: { hold: Hold; children: ReactNode }) {
	return <HoldContext.Provider value={hold}>{children}</HoldContext.Provider>
}

function useObserveOptions() {
	const runtime = useBackend()
	const hold = useContext(HoldContext)
	const { client, connection } = runtime
	const memory = memoryFor(runtime)
	return useMemo(
		() => ({ client, options: { connection, memory, hold } }),
		[client, connection, memory, hold],
	)
}

type ProviderAuthClient = Parameters<typeof ConvexBetterAuthProvider>[0]["authClient"]

export function BackendProvider({
	runtime,
	children,
}: {
	runtime: BackendRuntime
	children: ReactNode
}) {
	const inner = <RuntimeContext.Provider value={runtime}>{children}</RuntimeContext.Provider>
	if (!runtime.live) return inner
	return (
		<ConvexBetterAuthProvider
			client={runtime.live.convex}
			authClient={runtime.live.authClient as unknown as ProviderAuthClient}
		>
			{inner}
		</ConvexBetterAuthProvider>
	)
}

export function useBackend(): BackendRuntime {
	const runtime = useContext(RuntimeContext)
	if (!runtime) throw new Error("useBackend needs <BackendProvider> above it")
	return runtime
}

/** A live query: loading, ready (with `reconnecting` after the grace window) or error with retry. */
export function useBackendQuery<T>(spec: QuerySpec<T> | "skip"): Loadable<T> {
	const { client, options } = useObserveOptions()
	const key = spec === "skip" ? "skip" : specKey(spec as QuerySpec<unknown>)
	// biome-ignore lint/correctness/useExhaustiveDependencies: the spec is identified by its key
	const observed = useMemo(() => observeQuery(client, spec, options), [client, options, key])
	return useSyncExternalStore(observed.subscribe, observed.get, observed.get)
}

/** Cursor pages of a live query; `key` names the list (its arguments), so a new key starts over. */
export function usePaginatedBackendQuery<T>(
	spec: PagedSpec<T>,
	key: string,
): Paged<T> & { loadMore(): void } {
	const { client, options } = useObserveOptions()
	// biome-ignore lint/correctness/useExhaustiveDependencies: the spec is identified by its key
	const observed = useMemo(() => observePages(client, spec, options), [client, options, key])
	const state = useSyncExternalStore(observed.subscribe, observed.get, observed.get)
	return { ...state, loadMore: observed.loadMore }
}

/** Starts loading a query a route is about to show (call from a loader or on intent). */
export function usePrewarm(): (spec: QuerySpec<unknown>) => void {
	const { client, clock } = useBackend()
	return (spec) => prewarmQuery(client, spec, { clock })
}

export function useConnection(): Connection {
	const { connection } = useBackend()
	return useSyncExternalStore(connection.subscribe, connection.get, connection.get)
}

/** Whether a pending write is on its way: nobody can take it back, and its answer is coming. With the
 *  connection down it only waits, for as long as that takes, so nothing should wait for it. */
export function useOnItsWay(pending: boolean): boolean {
	return useConnection() !== "reconnecting" && pending
}

export function useSession(): Session {
	const { auth } = useBackend()
	return useSyncExternalStore(auth.subscribe, auth.getSnapshot, auth.getSnapshot)
}
