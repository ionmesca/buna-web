// The slots a composition root hands the shell (src/app/slots.ts in the app, stubs in tests).
import { createContext, type ReactNode, useContext } from "react"
import type { ShellSlots } from "./slots"

/** Lets everyone in: the stand-in until S1's real gate is plugged in, and the test gate. */
export function PassThroughGate({ children }: { children: ReactNode }) {
	return children
}

const SlotsContext = createContext<ShellSlots>({ SessionGate: PassThroughGate })

export function ShellSlotsProvider({
	slots,
	children,
}: {
	slots: ShellSlots
	children: ReactNode
}) {
	return <SlotsContext.Provider value={slots}>{children}</SlotsContext.Provider>
}

export function useShellSlots(): ShellSlots {
	return useContext(SlotsContext)
}
