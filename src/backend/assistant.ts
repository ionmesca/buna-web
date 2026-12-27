// Whether this backend has the assistant: chat, voice and import. A self-hosted Buna built from the
// demo rules (ADR 0016) runs without it, so its doors leave the app rather than refuse. The edition
// alone can't say so (a test backend is self-hosted with the agent on): a self-hosted install has
// the assistant when it says it hosts the agent (`agent/chat:getChatStatus`). The hosted app and the
// demo keep every door, and a read that fails counts as the assistant being there.
import { api } from "./api.gen"
import { querySpec, remembered } from "./query"
import { useBackend, useBackendQuery } from "./react"

const instanceSpec = remembered(querySpec(api.selfHost.instanceStatus, {}))
const chatSpec = remembered(querySpec(api.agent.chat.getChatStatus, {}))

/** The last answer a screen read, for actions' `available` (they run outside React). */
let lastAnswer = true

/** The answer from the two reads (pure, for tests): see the header. */
export function answerOf(
	instance: { status: string; data?: { edition: string } },
	chat: { status: string; data?: { enabled: boolean } },
): boolean | undefined {
	if (instance.status === "error") return true
	if (instance.status !== "ready") return undefined
	if (instance.data?.edition !== "self_host") return true
	if (chat.status === "error") return true
	return chat.status === "ready" ? chat.data?.enabled === true : undefined
}

/** Whether this install has the assistant; undefined until it has answered. */
export function useAssistantAnswer(): boolean | undefined {
	const fake = useBackend().mode === "fake"
	const instance = useBackendQuery(fake ? "skip" : instanceSpec)
	const selfHosted = instance.status === "ready" && instance.data.edition === "self_host"
	const chat = useBackendQuery(selfHosted ? chatSpec : "skip")
	const answer = fake ? true : answerOf(instance, chat)
	// Kept while rendering, so a screen drawn in the same pass agrees with it. Only an answer is
	// kept: a read still loading never puts a door back.
	if (answer !== undefined) lastAnswer = answer
	return answer
}

/** Whether this install has the assistant (there, until it has answered). */
export function useAssistant(): boolean {
	return useAssistantAnswer() ?? true
}

/** For an action's `available`: the assistant's doors apply only where it is. */
export function assistantAvailable(): boolean {
	return lastAnswer
}

/** For an action's `available`: what a person does by hand where there is no assistant to ask. */
export function withoutAssistant(): boolean {
	return !assistantAvailable()
}
