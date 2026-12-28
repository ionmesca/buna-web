// One message, pasted into the agent, connects Buna and starts the set-up; the agent says which clicks
// are left. This page then waits, and shows the kitchen filling in once it does. It never moves on by
// itself: the person does.
import { lazy, Suspense, useState } from "react"
import { writeClipboard } from "@/lib/copy-text"
import type { PlanningAgent } from "../agents"
import { firstMessage } from "../agents"
import type { Kitchen } from "../data"
import { AgentLogo } from "./AgentLogo"
import { Says } from "./Film"
import { Failure, Frame, MainButton, QuietButton } from "./Frame"
import { PeopleRow } from "./PeopleRow"

const ByHandSheet = lazy(() => import("./ByHandSheet"))

const PANEL =
	"flex min-h-72 flex-col gap-lg overflow-hidden rounded-panel bg-surface p-lg split:min-h-[27rem] split:p-xxl"

/** The message as it will be sent, and the agent about to answer. */
function Note({ agent, message, sent }: { agent: PlanningAgent; message: string; sent: boolean }) {
	return (
		<div aria-hidden="true" className={PANEL}>
			<div className="max-h-56 overflow-hidden mask-b-from-60% split:max-h-80">
				<Says long>{message}</Says>
			</div>
			<div className="flex items-center gap-md pl-1.5">
				<AgentLogo agent={agent.key} name={agent.name} size={44} />
				{sent ? (
					<span className="ob-pop flex h-10 items-center gap-1.5 rounded-panel rounded-bl-chip bg-card px-lg">
						{[0, 1, 2].map((dot) => (
							<span
								key={dot}
								style={{ "--i": dot } as React.CSSProperties}
								className="ob-dot size-2 rounded-full bg-label-secondary"
							/>
						))}
					</span>
				) : null}
			</div>
		</div>
	)
}

function useSend(agent: PlanningAgent, message: string, onSent: () => void) {
	const [refused, setRefused] = useState(false)
	const send = async () => {
		const copied = await writeClipboard(message)
		setRefused(!copied)
		if (!copied) return
		onSent()
		if (agent.opens) window.open(agent.opens, "_blank", "noopener")
	}
	return { send, refused }
}

interface ConnectStepProps {
	agent: PlanningAgent
	/** Buna's address for agents. */
	address: string
	kitchen?: Kitchen
	/** The message was copied before. */
	sent: boolean
	onSent: () => void
	onBack: () => void
	onNext: () => void
	onSkip: () => void
	skipping: boolean
	error: string | null
}

function SendIt(props: ConnectStepProps) {
	const { agent, address, sent, onSent, onBack, onSkip, skipping, error } = props
	const message = firstMessage(address)
	const { send, refused } = useSend(agent, message, onSent)
	const [byHand, setByHand] = useState(false)
	return (
		<Frame
			title={`Send this to ${agent.name}`}
			sub="It connects Buna, then sets up your kitchen"
			onBack={onBack}
			picture={<Note agent={agent} message={message} sent={sent} />}
			footer={
				<>
					<MainButton onClick={() => void send()}>
						{agent.opens ? `Copy and open ${agent.name}` : "Copy the message"}
					</MainButton>
					<p role="status" className="py-xs text-center text-subtitle text-label-secondary">
						{sent ? "Copied. Paste it and send" : "Then paste and send"}
					</p>
					<Failure>{error ?? (refused ? "Couldn't copy. Do it by hand instead." : null)}</Failure>
					<div className="grid grid-cols-2 gap-sm">
						<QuietButton onClick={() => setByHand(true)}>Do it by hand</QuietButton>
						<QuietButton onClick={onSkip} disabled={skipping}>
							Skip for now
						</QuietButton>
					</div>
				</>
			}
		>
			{byHand ? (
				<Suspense>
					<ByHandSheet agent={agent} address={address} onClose={() => setByHand(false)} />
				</Suspense>
			) : null}
		</Frame>
	)
}

/** The agent is in: the people it wrote down join the kitchen. */
function ItsIn({ agent, kitchen, onBack, onNext }: ConnectStepProps & { kitchen: Kitchen }) {
	const by = kitchen.by ?? { key: agent.key, name: agent.name }
	return (
		<Frame
			title={`${by.name} is in`}
			sub="It filled in what it could"
			onBack={onBack}
			picture={
				<div className={`${PANEL} justify-center gap-xxl`}>
					<PeopleRow people={kitchen.people} />
				</div>
			}
			footer={<MainButton onClick={onNext}>Choose what you like</MainButton>}
		/>
	)
}

export function ConnectStep(props: ConnectStepProps) {
	const { kitchen } = props
	if (kitchen && kitchen.state !== "empty") return <ItsIn {...props} kitchen={kitchen} />
	return <SendIt {...props} />
}
