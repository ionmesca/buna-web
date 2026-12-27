// "Connect an agent", paste-first: the prompt any assistant can follow, then a card per assistant
// for doing it by hand. OAuth in the browser, never a password or a token on this screen. A self-hosted
// Buna has no such sign-in: there each agent connects with a key (ConnectWithKey).
import { useState } from "react"
import { cn } from "@/design-system/cn"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import {
	AGENT_CLIENTS,
	type AgentClient,
	agentSetupPrompt,
	clientSetup,
	KEY_CLIENTS,
	type KeyClient,
	type KeySetup,
	keyClient,
} from "../agent-setup"
import { CopyField, copyText } from "./copy"
import { Group, GroupHeading } from "./parts"

function ClientCard({ client, url }: { client: AgentClient; url: string }) {
	const meta = AGENT_CLIENTS.find((entry) => entry.id === client)
	const setup = clientSetup(client, url)
	return (
		<div className="flex flex-col gap-md p-lg">
			<div className="flex flex-col gap-xs">
				<GroupHeading inside className="text-row-title text-label-primary">
					{meta?.title}
				</GroupHeading>
				{meta?.subtitle ? (
					<p className="text-subtitle text-label-secondary text-pretty">{meta.subtitle}</p>
				) : null}
			</div>
			{setup.kind === "steps" ? (
				<>
					<ol className="flex list-decimal flex-col gap-sm pl-lg text-body text-label-primary">
						{setup.steps.map((step) => (
							<li key={step} className="text-pretty">
								{step}
							</li>
						))}
					</ol>
					<CopyField text={setup.address} label="Copy the Buna address" />
				</>
			) : null}
			{setup.kind === "commands" ? (
				<>
					<CopyField text={setup.text} label={`Copy ${meta?.title} setup`} multiline />
					{setup.note ? <p className="text-subtitle text-label-secondary">{setup.note}</p> : null}
				</>
			) : null}
			{setup.kind === "handoff" ? (
				<>
					<Button
						className="self-start"
						onClick={async () => {
							await copyText(setup.copies)
							if (setup.opens) window.open(setup.opens, "_blank", "noopener")
						}}
					>
						<Icon name={setup.opens ? "external" : "copy"} />
						{setup.button}
					</Button>
					{setup.captions.map((caption) => (
						<p key={caption} className="text-subtitle text-label-secondary text-pretty">
							{caption}
						</p>
					))}
					{setup.address ? <CopyField text={setup.address} label="Copy the Buna address" /> : null}
				</>
			) : null}
		</div>
	)
}

function Pills<Id extends string>({
	options,
	value,
	onChange,
}: {
	options: ReadonlyArray<{ id: Id; title: string }>
	value: NoInfer<Id>
	onChange(id: NoInfer<Id>): void
}) {
	return (
		<div className="flex flex-wrap gap-sm">
			{options.map((entry) => (
				<button
					key={entry.id}
					type="button"
					aria-pressed={value === entry.id}
					onClick={() => onChange(entry.id)}
					className={cn(
						"min-h-(--touch-target) rounded-capsule px-lg text-body transition-[background-color,color] duration-(--dur-color) ease-out pointer-fine:min-h-9",
						value === entry.id
							? "bg-muted text-label-primary"
							: "text-label-secondary shadow-hairline [@media(hover:hover)]:hover:bg-fill-hover",
					)}
				>
					{entry.title}
				</button>
			))}
		</div>
	)
}

/** Pick the agent, make it a key: the next sheet has its setup to copy. */
export function ConnectWithKey({ onCreate }: { onCreate?: (setup: KeySetup) => void }) {
	const [client, setClient] = useState<KeyClient>("claudeCode")
	const setup = keyClient(client)
	return (
		<section aria-labelledby="pick-agent" className="flex flex-col gap-sm">
			<GroupHeading id="pick-agent" className="px-lg text-group-label text-label-secondary">
				Connect your own agent
			</GroupHeading>
			<Pills options={KEY_CLIENTS} value={client} onChange={setClient} />
			<div className="card-surface flex flex-col items-start gap-md p-lg">
				<p className="text-body text-label-primary text-pretty">
					Create a key and copy the setup for{" "}
					{setup.id === "other" ? "your own agent" : setup.title}.
				</p>
				<Button disabled={!onCreate} onClick={() => onCreate?.(setup)}>
					<Icon name="key" />
					Create key
				</Button>
			</div>
			<p className="px-lg text-footnote text-label-secondary text-pretty">
				It can use your plan, recipes, list and pantry. Never accounts or invites.
			</p>
		</section>
	)
}

export function ConnectAgent({ url }: { url: string }) {
	const [client, setClient] = useState<AgentClient>("chatgpt")
	const prompt = agentSetupPrompt(url)
	return (
		<>
			<Group
				label="Paste this to your assistant"
				footer="It sets itself up, then asks you to approve. No passwords inside."
			>
				<div className="p-md">
					<CopyField text={prompt} label="Copy setup for my assistant" multiline scrolls />
				</div>
			</Group>
			<section aria-labelledby="pick-assistant" className="flex flex-col gap-sm">
				<GroupHeading id="pick-assistant" className="px-lg text-group-label text-label-secondary">
					Or pick your assistant
				</GroupHeading>
				<Pills options={AGENT_CLIENTS} value={client} onChange={setClient} />
				<div className="card-surface">
					<ClientCard client={client} url={url} />
				</div>
			</section>
		</>
	)
}
