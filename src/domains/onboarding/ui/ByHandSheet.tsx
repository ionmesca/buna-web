// The clicks themselves, for a person who would rather do it alone: the same steps and the same address
// as Settings › Connected apps.
import { lazy, Suspense } from "react"
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/design-system/primitives/drawer"
import { loadAgentSteps } from "@/domains/settings"
import { type PlanningAgent, setUpMessage } from "../agents"

const AgentSteps = lazy(() => loadAgentSteps().then((module) => ({ default: module.AgentSteps })))

export default function ByHandSheet({
	agent,
	address,
	onClose,
}: {
	agent: PlanningAgent
	address: string
	onClose: () => void
}) {
	return (
		<Drawer open onOpenChange={(open) => !open && onClose()}>
			<DrawerContent data-density="comfortable">
				<DrawerHeader>
					<DrawerTitle>{`Connect ${agent.name}`}</DrawerTitle>
				</DrawerHeader>
				<Suspense>
					<AgentSteps
						client={agent.steps}
						name={agent.name}
						address={address}
						message={setUpMessage}
					/>
				</Suspense>
			</DrawerContent>
		</Drawer>
	)
}
