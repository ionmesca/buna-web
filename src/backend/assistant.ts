// Whether this backend has the assistant: chat, voice and import. A self-hosted Buna runs the
// household's own rules without it (ADR 0016), so its doors leave the app rather than refuse. The
// answer is the install's edition; the demo keeps every door. While the edition loads the assistant
// counts as there, so the hosted app never loses a door to a slow first read.
import { useLayoutEffect } from "react"
import { api } from "./api.gen"
import { querySpec, remembered } from "./query"
import { useBackend, useBackendQuery } from "./react"

const instanceSpec = remembered(querySpec(api.selfHost.instanceStatus, {}))

/** The last answer a screen read, for actions' `available` (they run outside React). */
let lastAnswer = true

/** Whether this install has the assistant; undefined until its edition has answered. */
export function useAssistantAnswer(): boolean | undefined {
	const backend = useBackend()
	const instance = useBackendQuery(backend.mode === "fake" ? "skip" : instanceSpec)
	if (backend.mode === "fake") return true
	return instance.status === "ready" ? instance.data.edition === "cloud" : undefined
}

/** Whether this install has the assistant (there, until the edition answers). */
export function useAssistant(): boolean {
	const here = useAssistantAnswer() ?? true
	useLayoutEffect(() => {
		lastAnswer = here
	}, [here])
	return here
}

/** For an action's `available`: the assistant's doors apply only where it is. */
export function assistantAvailable(): boolean {
	return lastAnswer
}
