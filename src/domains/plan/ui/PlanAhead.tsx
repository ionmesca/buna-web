// The way to the agent that plans the next dinners. The person's own, once one has connected that they can
// open and talk to: a sheet has the words to send it. Else Buna's, with the ask typed in. A household that has
// not said who plans for it yet may not know what an agent is: it is asked who should help first. A Buna
// without an assistant leads to connecting one.
import { api, querySpec, useAssistant, useBackendQuery } from "@/backend"
import { agentOf, connectedTokensSchema, planningAgent } from "@/backend/schemas/settings"
import { cn } from "@/design-system/cn"
import { AgentLogo } from "@/design-system/components/AgentLogo"
import { Button } from "@/design-system/primitives/button"
import { useKitchen } from "@/domains/onboarding"
import { useAsking } from "./ask/asking"
import { usePlanHost } from "./context"

const agentsSpec = querySpec(api.bearerAuth.listMyConnectionTokens, {}, (raw) => {
	const agent = planningAgent(connectedTokensSchema.parse(raw))
	return agent ? { known: agentOf(agent) } : null
})

const WHO = "/onboarding/who"

/** Who is asked, and how. Undefined while that is read: the words don't change under a finger. */
function usePlanner(rest: boolean) {
	const host = usePlanHost()
	const assistant = useAssistant()
	const { newcomer, loved } = useAsking()
	const agents = useBackendQuery(agentsSpec)
	const kitchen = useKitchen(newcomer && assistant)
	if (agents.status === "loading" || (newcomer && assistant && kitchen.status === "loading"))
		return undefined
	const what = rest ? "plan the rest" : "plan ahead"
	const agent = agents.status === "ready" ? agents.data : null
	if (agent && (agent.known?.opens || !assistant))
		return {
			words: `Ask ${agent.known?.name ?? "your agent"} to ${what}`,
			mark: agent.known?.mark,
			go: () => void host.run("plan_ahead", { own: true, ...(loved.length ? { loved } : {}) }),
		}
	if (!assistant) return { words: `Let your agent ${what}`, go: host.askAgent }
	if (kitchen.status === "ready" && kitchen.data.state === "empty")
		return { words: "Get help planning", go: () => host.navigate(WHO) }
	return { words: `Ask Buna to ${what}`, go: host.askAgent }
}

export function PlanAhead({
	rest = false,
	variant = "quiet",
}: {
	/** Some of the next dinners are planned already. */
	rest?: boolean
	variant?: "quiet" | "ordinary"
}) {
	const planner = usePlanner(rest)
	return (
		<Button
			variant={variant}
			onClick={planner?.go}
			className={cn(
				"min-h-12 max-w-full whitespace-normal desktop:min-h-11",
				!planner && "invisible",
			)}
		>
			{planner?.mark ? <AgentLogo mark={planner.mark} className="size-5" /> : null}
			{planner?.words ?? "Plan ahead"}
		</Button>
	)
}
