// One message, pasted into the agent, connects Buna and starts the set-up; the agent says which clicks
// are left. This page then waits. Once the agent is connected it says so, and Buna asks who eats here
// itself; where the agent fills in the kitchen, the page shows that instead. It never moves on by itself:
// the person does.
import { lazy, Suspense, useState } from "react"
import { AgentTile } from "@/design-system/components/AgentTile"
import { writeClipboard } from "@/lib/copy-text"
import type { PlanningAgent } from "../agents"
import { firstMessage } from "../agents"
import type { ComeIn } from "../connected"
import type { Kitchen } from "../data"
import { AgentFace } from "./AgentFace"
import { Says } from "./Film"
import { Failure, Frame, MainButton, MainLink, QuietButton, QuietRow } from "./Frame"
import { PeopleRow } from "./PeopleRow"

const ByHandSheet = lazy(() => import("./ByHandSheet"))

const PANEL =
	"flex min-h-72 flex-col gap-lg overflow-hidden rounded-panel bg-surface p-lg split:min-h-[27rem] split:p-xxl"

/** The message as it will be sent, and the agent about to answer. */
function Note({ agent, message, sent }: { agent: PlanningAgent; message: string; sent: boolean }) {
	return (
		<div className={PANEL}>
			<div className="max-h-56 overflow-hidden mask-b-from-60% split:max-h-80">
				<Says long>{message}</Says>
			</div>
			<div className="flex items-center gap-md pl-1.5">
				<AgentFace agent={agent.key} name={agent.name} size={44} />
				{sent ? (
					<span
						aria-hidden="true"
						className="ob-pop flex h-10 items-center gap-1.5 rounded-panel rounded-bl-chip bg-card px-lg"
					>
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

function useCopy(message: string) {
	const [refused, setRefused] = useState(false)
	const copy = async () => {
		const copied = await writeClipboard(message)
		setRefused(!copied)
		return copied
	}
	return { copy, refused }
}

type By = NonNullable<Kitchen["by"]>

interface ConnectStepProps {
	agent: PlanningAgent
	/** Buna's address for agents. */
	address: string
	kitchen?: Kitchen
	/** The agent that had set the kitchen up before this one was picked, by key. */
	before?: string | null
	/** The agent that got connected; null until one is. */
	connected?: ComeIn | null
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
	const { copy, refused } = useCopy(message)
	const send = async () => {
		if (!(await copy())) return
		onSent()
		if (agent.opens) window.open(agent.opens, "_blank", "noopener")
	}
	const [byHand, setByHand] = useState(false)
	return (
		<Frame
			title={`Send this to ${agent.name}`}
			sub="It connects Buna, then sets up your kitchen"
			onBack={onBack}
			picture={<Note agent={agent} message={message} sent={sent} />}
			footer={
				<>
					{sent && agent.opens ? (
						// Safari lets nothing open after the copy, and anyone may come back for the chat.
						<MainLink href={agent.opens} onClick={() => void copy()}>
							{`Open ${agent.name}`}
						</MainLink>
					) : (
						<MainButton onClick={() => void send()}>
							{agent.opens ? `Copy and open ${agent.name}` : "Copy the message"}
						</MainButton>
					)}
					<p role="status" className="py-xs text-center text-subtitle text-label-secondary">
						{sent ? "Copied. Paste it and send" : "Then paste and send"}
					</p>
					<Failure>{error ?? (refused ? "Couldn't copy. Do it by hand instead." : null)}</Failure>
					<QuietRow>
						<QuietButton onClick={() => setByHand(true)}>Do it by hand</QuietButton>
						<QuietButton onClick={onSkip} disabled={skipping}>
							Skip for now
						</QuietButton>
					</QuietRow>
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

/** Connected, and the kitchen is still theirs to fill in: two questions, as without an agent. */
function Connected(props: ConnectStepProps & { connected: ComeIn }) {
	const { connected, kitchen, onBack, onNext, onSkip, skipping, error } = props
	return (
		<Frame
			title={`${connected.name} is in`}
			sub={kitchen?.state === "empty" ? "Two quick questions, then your first dinners" : undefined}
			onBack={onBack}
			picture={
				<div className={`${PANEL} items-center justify-center`}>
					<span className="ob-pop">
						<AgentTile {...connected} size={96} />
					</span>
				</div>
			}
			footer={
				<>
					<Failure>{error}</Failure>
					<MainButton onClick={onNext}>Next</MainButton>
					<QuietButton onClick={onSkip} disabled={skipping}>
						Skip for now
					</QuietButton>
				</>
			}
		/>
	)
}

/** The agent is in: the people it wrote down join the kitchen. */
function ItsIn(props: ConnectStepProps & { kitchen: Kitchen; by: By }) {
	const { kitchen, by, onBack, onNext, error } = props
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
			footer={
				<>
					<Failure>{error}</Failure>
					<MainButton onClick={onNext}>
						{kitchen.state === "started" ? "Next" : "Choose what you like"}
					</MainButton>
				</>
			}
		/>
	)
}

export function ConnectStep(props: ConnectStepProps) {
	const { agent, before, connected, kitchen } = props
	const by = kitchen?.by
	// Another agent's work from before says nothing about this one.
	if (kitchen && by && (by.key === agent.key || by.key !== before))
		return <ItsIn {...props} kitchen={kitchen} by={by} />
	if (connected) return <Connected {...props} connected={connected} />
	return <SendIt {...props} />
}
