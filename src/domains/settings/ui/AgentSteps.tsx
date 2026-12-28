// One agent's few clicks, for a sheet outside Settings (the first session's "Do it by hand"): the same
// steps as its card in Connected apps, then the message that starts the set-up.
import { AGENT_CLIENTS, type AgentClient, clientSetup } from "../agent-setup"
import { CopyField } from "./copy"

export function AgentSteps({
	client,
	name,
	address,
	message,
}: {
	/** Left out for an agent we have no steps for. */
	client?: AgentClient
	name: string
	address: string
	message: string
}) {
	const setup = client ? clientSetup(client, address) : null
	const note = AGENT_CLIENTS.find((each) => each.id === client)?.subtitle
	const steps =
		setup?.kind === "steps"
			? setup.steps
			: [`In ${name}, find where you add a connector or an MCP server.`, "Paste the address."]
	return (
		<>
			{note ? <p className="text-pretty text-body text-label-secondary">{note}</p> : null}
			<ol className="flex list-decimal flex-col gap-sm pl-lg text-body text-label-primary">
				{steps.map((step) => (
					<li key={step} className="text-pretty">
						{step}
					</li>
				))}
			</ol>
			<CopyField text={address} label="Copy the Buna address" />
			<p className="text-body text-label-primary">Then send it this:</p>
			<CopyField text={message} label="Copy the message" multiline />
		</>
	)
}
