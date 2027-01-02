// The two pages about the agent: who plans with them, and the message that connects it. With them, which
// page comes after the agent is in, and which one Back leads to.
import { agentAddress } from "@/backend"
import { type AgentKey, agentOf } from "../agents"
import { type Kitchen, useConnectedAs } from "../data"
import { inFull } from "../people-changes"
import type { OnboardingStep } from "../status"
import { ConnectStep } from "./ConnectStep"
import { useDraft } from "./draft"
import { type Navigate, useLeave } from "./use-steps"
import { WhoStep } from "./WhoStep"

export interface StepProps {
	/** What couldn't be saved, and whose it is. */
	unsaved: string | null
	/** What it knows, and what was said here and is on its way there. */
	kitchen: Kitchen
	go: (step: OnboardingStep) => void
	onNavigate: Navigate
}

export function Who({ kitchen, unsaved, go, onNavigate }: StepProps) {
	const [, update] = useDraft()
	const skip = useLeave(onNavigate)
	const pick = (agent: AgentKey) => {
		update({ agent, before: kitchen.by?.key ?? null, sent: false })
		go(agent === "buna" ? "table" : "connect")
	}
	return (
		<WhoStep
			onPick={pick}
			onSkip={skip.run}
			skipping={skip.pending}
			error={inFull(unsaved, skip.error)}
		/>
	)
}

/** What comes after the agent is in. Who eats here and what they can't is asked by Buna, unless the agent
 *  has said it. */
const NEXT = { empty: "table", started: "food", ready: "choose" } as const

/** The page before this one: Buna's question, where Buna asked it. */
export function backTo(
	question: OnboardingStep,
	agent: AgentKey | null,
	{ by }: Kitchen,
): OnboardingStep | null {
	return agent && (agent === "buna" || !by ? question : "connect")
}

export function Connect({ kitchen, unsaved, go, onNavigate }: StepProps) {
	const [draft, update] = useDraft()
	const skip = useLeave(onNavigate)
	const agent = agentOf(draft.agent ?? "claude")
	return (
		<ConnectStep
			agent={agent}
			connected={useConnectedAs(agent)}
			address={agentAddress()}
			kitchen={kitchen}
			before={draft.before}
			sent={draft.sent}
			onSent={() => update({ sent: true })}
			onBack={() => go("who")}
			onNext={() => go(NEXT[kitchen.state])}
			onSkip={skip.run}
			skipping={skip.pending}
			error={inFull(unsaved, skip.error)}
		/>
	)
}
