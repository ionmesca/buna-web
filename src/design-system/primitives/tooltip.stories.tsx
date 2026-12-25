import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect, waitFor, within } from "storybook/test"
import { Icon } from "../icons/Icon"
import { Button } from "./button"
import { Tooltip, TooltipContent } from "./tooltip"

const meta = {
	title: "Primitives/Tooltip",
	component: Tooltip,
} satisfies Meta<typeof Tooltip>

export default meta
type Story = StoryObj<typeof meta>

function Anchored() {
	const [button, setButton] = useState<HTMLButtonElement | null>(null)
	return (
		<div className="flex min-h-32 items-start justify-center">
			<Button ref={setButton} variant="quiet" size="icon-sm" aria-label="Search">
				<Icon name="search" />
			</Button>
			<Tooltip open={button !== null}>
				<TooltipContent anchor={button}>
					Search <span className="opacity-70">⌘K</span>
				</TooltipContent>
			</Tooltip>
		</div>
	)
}

/** Open: the ink capsule under what it names. The app's one host is Components/NameTips. */
export const Open: Story = {
	tags: ["visual"],
	render: () => <Anchored />,
	play: async () => {
		const tip = await within(document.body).findByText("Search")
		await waitFor(() => expect(tip).toBeVisible())
	},
}
