// The clicks themselves, for a person who would rather do it alone: the same steps and the same address
// as Settings › Agents.
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/design-system/primitives/drawer"
import { AgentSteps } from "@/domains/settings"
import { type PlanningAgent, setUpMessage } from "../agents"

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
				<AgentSteps
					client={agent.steps}
					name={agent.name}
					address={address}
					message={setUpMessage}
				/>
			</DrawerContent>
		</Drawer>
	)
}
