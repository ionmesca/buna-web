// "Connect an agent", paste-first: the prompt any assistant can follow, then a card per assistant
// for doing it by hand. OAuth in the browser, never a password or a token on this screen.
import { useState } from "react"
import { cn } from "@/design-system/cn"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import { AGENT_CLIENTS, type AgentClient, agentSetupPrompt, clientSetup } from "../agent-setup"
import { CopyField, copyText } from "./copy"
import { Group } from "./parts"

function ClientCard({ client, url }: { client: AgentClient; url: string }) {
	const meta = AGENT_CLIENTS.find((entry) => entry.id === client)
	const setup = clientSetup(client, url)
	return (
		<div className="flex flex-col gap-md p-lg">
			<div className="flex flex-col gap-xs">
				<h4 className="text-row-title text-label-primary">{meta?.title}</h4>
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

export function ConnectAgent({ url }: { url: string }) {
	const [client, setClient] = useState<AgentClient>("chatgpt")
	const prompt = agentSetupPrompt(url)
	return (
		<>
			<Group
				label="Paste this to your assistant"
				footer="Works with any assistant. It sets itself up, then asks you to approve. No passwords inside."
			>
				<div className="p-md">
					<div className="max-h-56 overflow-y-auto rounded-row">
						<CopyField text={prompt} label="Copy setup for my assistant" multiline />
					</div>
				</div>
			</Group>
			<section aria-labelledby="pick-assistant" className="flex flex-col gap-sm">
				<h3 id="pick-assistant" className="px-lg text-group-label text-label-secondary">
					Or pick your assistant
				</h3>
				<div className="flex flex-wrap gap-sm px-xs">
					{AGENT_CLIENTS.map((entry) => (
						<button
							key={entry.id}
							type="button"
							aria-pressed={client === entry.id}
							onClick={() => setClient(entry.id)}
							className={cn(
								"min-h-(--touch-target) rounded-capsule px-lg text-body transition-[background-color,color] duration-(--dur-color) ease-out pointer-fine:min-h-9",
								client === entry.id
									? "bg-muted text-label-primary"
									: "text-label-secondary shadow-hairline [@media(hover:hover)]:hover:bg-fill-hover",
							)}
						>
							{entry.title}
						</button>
					))}
				</div>
				<div className="rounded-card bg-card shadow-[var(--shadow-hairline),var(--shadow-top-light)]">
					<ClientCard client={client} url={url} />
				</div>
			</section>
		</>
	)
}
