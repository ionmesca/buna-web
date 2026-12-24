// The setup checklist, as the card on the Plan and in Settings, and the sidebar's pill.
import type { Meta, StoryObj } from "@storybook/react-vite"
import { DemoParts, Gallery, State } from "../../../../fixtures/household/demo-world"
import { SetupCard } from "./SetupCard"
import { SetupPill } from "./SetupPill"

const meta = { title: "Household" } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

export const Setup: Story = {
	render: () => (
		<DemoParts>
			<Gallery>
				<State name="On the Plan">
					<SetupCard />
				</State>
				<State name="In Settings">
					<SetupCard placement="settings" />
				</State>
				<State name="In the sidebar">
					<SetupPill />
				</State>
			</Gallery>
		</DemoParts>
	),
}
