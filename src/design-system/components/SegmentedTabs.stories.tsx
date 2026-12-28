import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect, userEvent } from "storybook/test"
import { SegmentedTabs, type SegmentedTabsItem, SegmentedTabsPanel } from "./SegmentedTabs"

type PlanView = "plan" | "history"
const PLAN: SegmentedTabsItem<PlanView>[] = [
	{ value: "plan", label: "Plan" },
	{ value: "history", label: "History" },
]

type Units = "metric" | "imperial" | "mix"
const UNITS: SegmentedTabsItem<Units>[] = [
	{ value: "metric", label: "Metric" },
	{ value: "imperial", label: "Imperial" },
	{ value: "mix", label: "As written" },
]

const meta = {
	title: "Components/SegmentedTabs",
	component: SegmentedTabs,
	args: { items: PLAN, value: "plan", onValueChange: () => {}, "aria-label": "Plan views" },
} satisfies Meta<typeof SegmentedTabs>

export default meta
type Story = StoryObj<typeof meta>

function Controlled<V extends string>(props: {
	items: SegmentedTabsItem<V>[]
	initial: V
	label: string
	variant?: "tabs" | "segmented" | "room"
	panels?: boolean
}) {
	const [value, setValue] = useState<V>(props.initial)
	return (
		<SegmentedTabs
			items={props.items}
			value={value}
			onValueChange={setValue}
			aria-label={props.label}
			variant={props.variant}
		>
			{props.panels
				? props.items.map((item) => (
						<SegmentedTabsPanel
							key={item.value}
							value={item.value}
							className="pt-lg text-body text-label-primary"
						>
							{item.label} content
						</SegmentedTabsPanel>
					))
				: null}
		</SegmentedTabs>
	)
}

/** Both variants side by side, with an attention badge. */
export const Overview: Story = {
	tags: ["visual"],
	render: () => (
		<div className="flex max-w-120 flex-col gap-xxl">
			<Controlled items={PLAN} initial="plan" label="Plan views" />
			<Controlled
				items={[
					{ value: "groceries", label: "Groceries" },
					{ value: "pantry", label: "Pantry" },
					{ value: "imports", label: "Needs review", badge: 3 },
				]}
				initial="pantry"
				label="Shopping views"
			/>
			<Controlled items={UNITS} initial="imperial" label="Units" variant="segmented" />
		</div>
	),
}

/** The switch of a room on a phone: the width of the page, tall enough for a thumb. */
export const Room: Story = {
	tags: ["visual"],
	globals: { density: "comfortable", viewport: { value: "phone", isRotated: false } },
	render: () => (
		<Controlled
			items={[
				{ value: "upcoming", label: "Upcoming", badge: 2 },
				{ value: "history", label: "History" },
			]}
			initial="upcoming"
			label="Plan views"
			variant="room"
		/>
	),
}

/** Click to switch: the pill slides on the selection spring. */
export const Tabs: Story = {
	render: () => <Controlled items={PLAN} initial="plan" label="Plan views" panels />,
	play: async ({ canvas }) => {
		await userEvent.click(canvas.getByRole("tab", { name: "History" }))
		await expect(canvas.getByRole("tab", { name: "History" })).toHaveAttribute(
			"aria-selected",
			"true",
		)
		await expect(canvas.getByRole("tabpanel", { name: "History" })).toHaveTextContent(
			"History content",
		)
	},
}

/** Arrow keys move the selection (the pill jumps; a key press is frequent). */
export const Keyboard: Story = {
	render: () => <Controlled items={UNITS} initial="metric" label="Units" variant="segmented" />,
	play: async ({ canvas }) => {
		const metric = canvas.getByRole("tab", { name: "Metric" })
		metric.focus()
		await userEvent.keyboard("{ArrowRight}")
		await expect(canvas.getByRole("tab", { name: "Imperial" })).toHaveAttribute(
			"aria-selected",
			"true",
		)
		await userEvent.keyboard("{ArrowRight}")
		await expect(canvas.getByRole("tab", { name: "As written" })).toHaveAttribute(
			"aria-selected",
			"true",
		)
		await userEvent.keyboard("{ArrowLeft}")
		await expect(canvas.getByRole("tab", { name: "Imperial" })).toHaveAttribute(
			"aria-selected",
			"true",
		)
		await expect(metric).toHaveAttribute("aria-selected", "false")
	},
}
