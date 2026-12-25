import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect } from "storybook/test"
import { Icon } from "../icons/Icon"
import { IconButton } from "./IconButton"
import { TopBarPill } from "./TopBarPill"

const meta = {
	title: "Components/TopBarPill",
	component: TopBarPill,
	args: { "aria-label": "Plan actions", children: null },
} satisfies Meta<typeof TopBarPill>

export default meta
type Story = StoryObj<typeof meta>

/** One, two and three controls, beside a screen title, over a page so the glass shows. */
export const Overview: Story = {
	tags: ["visual"],
	render: () => (
		<div className="flex max-w-120 flex-col gap-xl">
			<div className="flex items-center justify-between">
				<h2 className="text-title text-label-primary">Plan</h2>
				<TopBarPill aria-label="Plan actions">
					<IconButton register="chrome" icon="add" aria-label="Add a meal" />
				</TopBarPill>
			</div>
			<div className="flex items-center justify-between">
				<h2 className="text-title text-label-primary">Library</h2>
				<TopBarPill aria-label="Library actions">
					<IconButton register="chrome" icon="add" aria-label="Add a recipe" />
					<IconButton register="chrome" icon="history" aria-label="Activity" />
				</TopBarPill>
			</div>
			<div className="flex items-center justify-between">
				<h2 className="text-title text-label-primary">Shopping</h2>
				<TopBarPill aria-label="Shopping actions">
					<IconButton register="chrome" icon="share" aria-label="Share list" />
					<IconButton register="chrome" icon="filter" aria-label="Group by" />
					<IconButton register="chrome" icon="more" aria-label="More actions" />
				</TopBarPill>
			</div>
		</div>
	),
	play: async ({ canvas }) => {
		const pill = canvas.getByRole("group", { name: "Shopping actions" })
		await expect(pill).toBeVisible()
		await expect(pill.querySelectorAll("button")).toHaveLength(3)
		await expect(canvas.getByRole("button", { name: "Share list" })).toBeEnabled()
	},
}

/** With an account door: it closes the pill as its last cell, and stands alone without the rest. */
export const WithEnd: Story = {
	render: () => {
		const door = (
			<a
				href="#account"
				aria-label="Account"
				className="grid size-(--bar-secondary) place-items-center rounded-full bg-muted text-label-secondary"
			>
				<Icon name="avatar" size="md" />
			</a>
		)
		return (
			<div className="flex max-w-120 flex-col gap-xl">
				<div className="flex items-center justify-between">
					<h2 className="text-title text-label-primary">Library</h2>
					<TopBarPill aria-label="Library actions" end={door}>
						<IconButton register="chrome" icon="history" aria-label="Activity" />
					</TopBarPill>
				</div>
				<div className="flex items-center justify-between">
					<h2 className="text-title text-label-primary">Plan</h2>
					<TopBarPill aria-label="Plan actions" end={door} />
				</div>
			</div>
		)
	},
	play: async ({ canvas }) => {
		const alone = canvas.getByRole("group", { name: "Plan actions" })
		await expect(alone.getBoundingClientRect().width).toBe(alone.getBoundingClientRect().height)
	},
}

/** Over a busy photo-like ground: the glass blurs what is behind it. */
export const OverContent: Story = {
	render: () => (
		<div className="relative max-w-120 overflow-hidden rounded-card bg-surface p-lg">
			<div className="flex flex-col gap-sm" aria-hidden="true">
				{["Tomato rice", "Miso salmon", "Lentil soup", "Pea risotto"].map((t) => (
					<p key={t} className="text-title text-label-secondary">
						{t}
					</p>
				))}
			</div>
			<TopBarPill aria-label="Recipe actions" className="absolute top-lg right-lg">
				<IconButton register="chrome" icon="bookmark" aria-label="Save recipe" />
				<IconButton register="chrome" icon="more" aria-label="More actions" />
			</TopBarPill>
		</div>
	),
}
