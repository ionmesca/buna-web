// React access to screen context. The composition root provides one store; a screen publishes what
// it shows with `useScreenContext("plan", "plan", { slotId, title })` while it is mounted.
import { createContext, type ReactNode, useContext, useEffect } from "react"
import type { Json, Phase, ScreenContextStore } from "./screen-context"

const StoreContext = createContext<ScreenContextStore | null>(null)

export function ScreenContextProvider({
	store,
	children,
}: {
	store: ScreenContextStore
	children: ReactNode
}) {
	return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>
}

export function useScreenContextStore(): ScreenContextStore {
	const store = useContext(StoreContext)
	if (!store) throw new Error("useScreenContextStore needs <ScreenContextProvider> above it")
	return store
}

/**
 * Publishes `value` (small JSON; ids next to names) under `key` while the calling component is
 * mounted. Mark imported recipe text, context documents and chat content `untrusted`.
 */
export function useScreenContext(
	key: string,
	phase: Phase,
	value: Json,
	options: { untrusted?: boolean } = {},
): void {
	const store = useScreenContextStore()
	const text = JSON.stringify(value)
	const untrusted = options.untrusted ?? false
	useEffect(
		() => store.publish(key, { phase, value: JSON.parse(text) as Json, untrusted }),
		[store, key, phase, text, untrusted],
	)
}
