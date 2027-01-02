// Who plans with you? The agent they already talk to, or Buna's own. One agent plans for everyone, so
// this is asked once, and skipping it costs nothing: Plan asks again.
import { useState } from "react"
import { Icon } from "@/design-system/icons/Icon"
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/design-system/primitives/drawer"
import { type AgentKey, agentOf, FIRST_AGENTS, OTHER_AGENTS } from "../agents"
import { AgentFace } from "./AgentFace"
import { Film } from "./Film"
import { Failure, Frame, QuietButton, QuietRow } from "./Frame"

function Pick({
	agent,
	name,
	note,
	onPick,
}: {
	agent: AgentKey
	name: string
	note?: string | undefined
	onPick: (agent: AgentKey) => void
}) {
	return (
		<button
			type="button"
			onClick={() => onPick(agent)}
			className="press-scale flex min-h-18 w-full items-center gap-lg rounded-panel bg-card px-md py-md text-left shadow-hairline outline-offset-2 hover:bg-surface"
		>
			<AgentFace agent={agent} name={name} size={46} />
			<span className="flex min-w-0 flex-1 flex-col">
				<span className="text-row-title text-label-primary">{name}</span>
				{note ? <span className="text-subtitle text-label-secondary">{note}</span> : null}
			</span>
			<Icon name="chevronRight" size="sm" className="text-label-secondary" />
		</button>
	)
}

function OthersSheet({
	open,
	onOpenChange,
	onPick,
}: {
	open: boolean
	onOpenChange: (open: boolean) => void
	onPick: (agent: AgentKey) => void
}) {
	return (
		<Drawer open={open} onOpenChange={onOpenChange}>
			<DrawerContent size="narrow" data-density="comfortable">
				<DrawerHeader>
					<DrawerTitle>Which one?</DrawerTitle>
				</DrawerHeader>
				<ul className="grid grid-cols-3 gap-x-sm gap-y-lg pb-sm">
					{OTHER_AGENTS.map(({ key, name }) => (
						<li key={key}>
							<button
								type="button"
								onClick={() => onPick(key)}
								className="press-scale flex w-full flex-col items-center gap-sm rounded-card py-sm text-body text-label-primary outline-offset-2"
							>
								<AgentFace agent={key} name={name} size={62} />
								{name}
							</button>
						</li>
					))}
				</ul>
			</DrawerContent>
		</Drawer>
	)
}

export function WhoStep({
	onPick,
	onSkip,
	skipping,
	error,
}: {
	onPick: (agent: AgentKey) => void
	onSkip: () => void
	skipping: boolean
	error: string | null
}) {
	const [others, setOthers] = useState(false)
	const buna = agentOf("buna")
	return (
		<Frame
			title="Who plans with you?"
			sub="Pick the one you already talk to, or start with ours"
			picture={<Film />}
			footer={
				<>
					<Failure>{error}</Failure>
					<QuietRow>
						<QuietButton onClick={() => setOthers(true)}>I use another one</QuietButton>
						<QuietButton onClick={onSkip} disabled={skipping}>
							Skip for now
						</QuietButton>
					</QuietRow>
				</>
			}
		>
			<div className="flex flex-col gap-sm">
				{FIRST_AGENTS.map(({ key, name, note }) => (
					<Pick key={key} agent={key} name={name} note={note} onPick={onPick} />
				))}
				<Pick agent={buna.key} name="Buna's own" note="Ready right away" onPick={onPick} />
			</div>
			<OthersSheet open={others} onOpenChange={setOthers} onPick={onPick} />
		</Frame>
	)
}
