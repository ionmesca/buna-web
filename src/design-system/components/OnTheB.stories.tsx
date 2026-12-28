import type { Meta, StoryObj } from "@storybook/react-vite"
import { EmptyPan, OnTheB } from "./OnTheB"

const meta = {
	title: "Components/OnTheB",
	component: OnTheB,
	args: {
		children: <img src="/art/table/pan.webp" alt="" className="h-auto w-55 max-w-none" />,
	},
} satisfies Meta<typeof OnTheB>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = { tags: ["visual"] }
/** Nothing cooked, or nothing to cook by. */
export const Pan: Story = { render: () => <EmptyPan /> }
