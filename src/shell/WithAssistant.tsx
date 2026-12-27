// A page that is the assistant's own (Chat, Imports, onboarding's first plan, its Settings): on an install without
// it (a self-hosted Buna, ADR 0016) its address leads to the room that stands in for it.
import { Navigate } from "@tanstack/react-router"
import type { ReactNode } from "react"
import { useAssistant, useAssistantAnswer } from "@/backend"

export function WithAssistant({
	otherwise,
	children,
}: {
	otherwise: "/plan" | "/library" | "/settings"
	children: ReactNode
}) {
	const assistant = useAssistant()
	return assistant ? children : <Navigate to={otherwise} replace />
}

/** The other way round: a page for what a person does by hand where there is no assistant. */
export function WithoutAssistant({ children }: { children: ReactNode }) {
	const assistant = useAssistantAnswer()
	if (assistant === undefined) return null
	return assistant ? <Navigate to="/library" replace /> : children
}
