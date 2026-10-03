import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect } from "storybook/test"
import { ICONS, type IconName } from "./catalogue.gen"
import { Icon } from "./Icon"

const names = Object.keys(ICONS) as IconName[]
const active = names.filter((n) => "fill" in ICONS[n])

const meta = {
	title: "Foundations/Icons",
	component: Icon,
	args: { name: "plan" },
} satisfies Meta<typeof Icon>

export default meta
type Story = StoryObj<typeof meta>

export const Single: Story = {
	args: { name: "shopping", size: "chrome", label: "Shopping" },
	play: async ({ canvas }) => {
		await expect(canvas.getByRole("img", { name: "Shopping" })).toBeVisible()
	},
}

/** Every native name, Regular at rest. Hover a tile for its semantic name. */
export const Catalogue: Story = {
	tags: ["visual"],
	render: () => (
		<div className="grid grid-cols-[repeat(auto-fill,minmax(88px,1fr))] gap-sm">
			{names.map((name) => (
				<figure
					key={name}
					className="flex flex-col items-center gap-xs rounded-row bg-card p-sm text-label-primary shadow-hairline"
				>
					<Icon name={name} size="lg" />
					<figcaption className="w-full truncate text-center text-caption text-label-secondary">
						{name}
					</figcaption>
				</figure>
			))}
		</div>
	),
}

/** The 14 icons with an active state: Regular beside Fill. */
export const ActiveStates: Story = {
	tags: ["visual"],
	render: () => (
		<div className="grid grid-cols-[repeat(auto-fill,minmax(120px,1fr))] gap-sm">
			{active.map((name) => (
				<figure
					key={name}
					className="flex flex-col items-center gap-xs rounded-row bg-card p-sm shadow-hairline"
				>
					<span className="flex gap-md text-label-primary">
						<Icon name={name} size="chrome" />
						<Icon name={name} size="chrome" active />
					</span>
					<figcaption className="text-caption text-label-secondary">{name}</figcaption>
				</figure>
			))}
		</div>
	),
}

/** The 1.3 × text rule: the default box follows the text it sits beside. */
export const BesideText: Story = {
	render: () => (
		<div className="flex flex-col gap-md text-label-primary">
			{(["text-caption", "text-footnote", "text-subtitle", "text-body", "text-title"] as const).map(
				(role) => (
					<p key={role} className={`${role} flex items-center gap-xs`}>
						<Icon name="plan" />
						<span>Plan the next few days</span>
						<span className="text-label-secondary">({role.replace("text-", "")})</span>
					</p>
				),
			)}
		</div>
	),
}
