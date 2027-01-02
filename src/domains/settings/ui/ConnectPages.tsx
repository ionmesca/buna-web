// The pages of "Connect an agent" (ConnectPanel): the agents Buna has steps for, then one agent's few steps
// with what to copy, then the moment it is in. OAuth in the browser, never a password or a token on this
// screen. A self-hosted Buna without the assistant has no such sign-in: there an agent connects with a key,
// made in the sheet its row opens (TokenDialog).
import type { ReactNode } from "react"
import { type AgentMark, AgentTile } from "@/design-system/components/AgentLogo"
import { BunaTile } from "@/design-system/components/BunaMark"
import { StepNumber } from "@/design-system/components/StepNumber"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import {
	AGENT_CLIENTS,
	type AgentClient,
	agentSetupPrompt,
	type ClientSetup,
	clientSetup,
	KEY_CLIENTS,
	type KeyClient,
	type KeySetup,
} from "../agent-setup"
import { copyText } from "./copy"
import { ROW_CHEVRON } from "./parts"

const MARK: Record<Exclude<AgentClient | KeyClient, "other">, AgentMark> = {
	claudeAI: "claude",
	chatgpt: "chatgpt",
	grok: "grok",
	claudeCode: "claudeCode",
	codex: "codex",
	cursor: "cursor",
}

export const agentOf = (id: string | undefined) => AGENT_CLIENTS.find((agent) => agent.id === id)

const TILE = "grid size-10 shrink-0 place-items-center text-label-secondary"

function Choice({
	tile,
	title,
	detail,
	disabled,
	onPick,
}: {
	tile: ReactNode
	title: string
	detail?: string
	disabled?: boolean
	onPick(): void
}) {
	return (
		<button
			type="button"
			disabled={disabled}
			onClick={onPick}
			className="press-row hover-wash flex min-h-16 w-full cursor-pointer items-center gap-md rounded-row px-sm text-left disabled:cursor-not-allowed disabled:opacity-40"
		>
			{tile}
			<span className="flex min-w-0 flex-1 flex-col">
				<span className="text-label-primary text-row-title">{title}</span>
				{detail ? <span className="text-footnote text-label-secondary">{detail}</span> : null}
			</span>
			{ROW_CHEVRON}
		</button>
	)
}

/** The agents to pick from. With `keys` each connects with a key of its own. */
export function Agents({
	keys,
	onPick,
	onCreate,
}: {
	keys: boolean
	onPick(client: AgentClient): void
	/** Absent until the household a key is for has loaded. */
	onCreate?(setup?: KeySetup): void
}) {
	if (keys)
		return (
			<>
				<div className="-mx-sm flex flex-col">
					{KEY_CLIENTS.map((agent) => (
						<Choice
							key={agent.id}
							tile={
								agent.id === "other" ? (
									<Icon name="key" size="md" className={TILE} />
								) : (
									<AgentTile mark={MARK[agent.id]} name={agent.title} />
								)
							}
							title={agent.title}
							disabled={!onCreate}
							onPick={() => onCreate?.(agent)}
						/>
					))}
				</div>
				<p className="pt-sm text-footnote text-label-secondary text-pretty">
					It can use your plan, recipes, list and pantry. Never accounts or invites.
				</p>
			</>
		)
	return (
		<div className="-mx-sm flex flex-col">
			{AGENT_CLIENTS.map((agent) => (
				<Choice
					key={agent.id}
					tile={<AgentTile mark={MARK[agent.id]} name={agent.title} />}
					title={agent.title}
					onPick={() => onPick(agent.id)}
				/>
			))}
			<Choice
				tile={
					<span className={TILE}>
						<Icon name="key" size="md" />
					</span>
				}
				title="Create manual token"
				detail="Only for tools that can't open a browser."
				disabled={!onCreate}
				onPick={() => onCreate?.()}
			/>
		</div>
	)
}

/** One agent's setup as numbered steps, what goes in between them, and what its one button copies. */
function stepsOf(setup: ClientSetup, note: string | undefined) {
	if (setup.kind === "steps")
		return { steps: setup.steps, shows: setup.address, copies: setup.address, verb: "Copy address" }
	if (setup.kind === "commands")
		return {
			steps: [note, setup.note].filter((step) => step !== undefined),
			shows: setup.text,
			copies: setup.text,
			verb: "Copy command",
		}
	return {
		steps: setup.captions,
		shows: setup.address,
		copies: setup.copies,
		verb: setup.button,
	}
}

export function Steps({ client, url }: { client: AgentClient; url: string }) {
	const agent = agentOf(client)
	const title = agent?.title ?? ""
	const setup = clientSetup(client, url)
	const { steps, shows, copies, verb } = stepsOf(setup, agent?.subtitle)
	return (
		<div className="flex flex-col gap-xl">
			<div className="flex flex-col items-center gap-md pt-md text-center">
				<AgentTile mark={MARK[client]} name={title} size="large" />
				{setup.kind === "steps" && agent?.subtitle ? (
					<p className="max-w-[34ch] text-balance text-footnote text-label-secondary">
						{agent.subtitle}
					</p>
				) : null}
			</div>
			<ol className="flex flex-col gap-lg">
				{steps.map((step, index) => (
					<li key={step} className="flex gap-md text-body text-label-primary">
						<StepNumber className="self-start">{index + 1}</StepNumber>
						<span className="min-w-0 flex-1 text-pretty">{step}</span>
					</li>
				))}
			</ol>
			{shows ? (
				<code className="block whitespace-pre-wrap rounded-row bg-muted px-md py-md font-mono text-label-primary text-subtitle select-text [overflow-wrap:anywhere]">
					{shows}
				</code>
			) : null}
			<div className="flex flex-col gap-sm">
				<Button
					variant="affirmative"
					size="block"
					className={WIDE}
					onClick={() => void copyText(copies)}
				>
					{verb}
				</Button>
				<Button size="block" className={WIDE} onClick={() => void copyText(agentSetupPrompt(url))}>
					Copy a message for {title}
				</Button>
				<p className="pt-xs text-center text-balance text-footnote text-label-secondary">
					With the message it sets itself up, then asks you to approve.
				</p>
			</div>
		</div>
	)
}

/** In a card as in a sheet, as wide as what it copies. */
const WIDE = "desktop:min-h-11 desktop:w-full"

/** The moment it is in. Its logo stands there only when it is the one whose steps were open. */
export function Connected({
	label,
	client,
	onDone,
}: {
	label: string
	client: AgentClient | undefined
	onDone(): void
}) {
	const same = agentOf(client)?.title.toLowerCase() === label.toLowerCase()
	return (
		<div className="flex flex-col items-center gap-xl py-xxl text-center">
			<span className="flex items-center gap-md">
				<BunaTile side={72} />
				<Icon
					name="done"
					active
					size="lg"
					className="text-status-success transition-[scale,opacity] duration-(--dur-color) ease-out starting:scale-50 starting:opacity-0"
				/>
				<AgentTile mark={same && client ? MARK[client] : undefined} name={label} size="large" />
			</span>
			<p className="text-balance text-heading text-label-primary wrap-anywhere">
				{label} is connected
			</p>
			<Button variant="affirmative" onClick={onDone}>
				Done
			</Button>
		</div>
	)
}
