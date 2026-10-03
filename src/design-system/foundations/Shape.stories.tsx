import type { Meta, StoryObj } from "@storybook/react-vite"
import type { ReactNode } from "react"
import { expect } from "storybook/test"
import { radius, spacing } from "../tokens/tokens.gen"

// Spacing, radii, elevation and materials. Literal class names below so Tailwind emits them.

// Bars use the variable directly: w-xs…w-xl are the stock container widths (CONTAINER_WIDTHS).
const SPACE: Array<[keyof typeof spacing, string]> = [
	["xs", "--spacing-xs"],
	["sm", "--spacing-sm"],
	["md", "--spacing-md"],
	["rowGap", "--spacing-row-gap"],
	["lg", "--spacing-lg"],
	["xl", "--spacing-xl"],
	["xxl", "--spacing-xxl"],
]

const RADII: Array<[keyof typeof radius | "capsule", string, string]> = [
	["xs", "rounded-xs", "tags, tiny marks"],
	["chip", "rounded-chip", "chips, small buttons, thumbs"],
	["row", "rounded-row", "rows, fields, menus"],
	["card", "rounded-card", "cards, sheets, dialogs"],
	["panel", "rounded-panel", "the plus panel (card + tile gap)"],
	["capsule", "rounded-capsule", "pills, bars, segmented tabs"],
]

const ELEVATION: Array<[string, string, string]> = [
	["hairline", "shadow-hairline", "resting cards and rows: a line, not a shadow"],
	["bar", "shadow-bar", "floating bottom bars and pills"],
	["detached", "shadow-detached", "a detached tile or chip"],
	["card-lift", "shadow-card-lift", "a card lifted while dragged"],
	["pop", "shadow-pop", "menus, popovers, dialogs"],
	["top-light", "shadow-top-light", "dark-only top edge light on raised cards"],
]

function Frame({ children }: { children: ReactNode }) {
	return <div className="flex max-w-3xl flex-col gap-sm">{children}</div>
}

function Spacing() {
	return (
		<Frame>
			{SPACE.map(([name, cssVar]) => (
				<div key={name} className="flex items-center gap-md">
					<code className="w-24 text-caption">{name}</code>
					<span className="tabular w-10 text-right text-caption text-label-secondary">
						{spacing[name]}px
					</span>
					<span
						data-space={name}
						className="h-4 rounded-xs bg-action-affirmative"
						style={{ width: `var(${cssVar})` }}
					/>
				</div>
			))}
		</Frame>
	)
}

const meta = {
	title: "Foundations/Shape",
	component: Spacing,
} satisfies Meta<typeof Spacing>

export default meta
type Story = StoryObj<typeof meta>

export const Spaces: Story = {
	play: async ({ canvasElement }) => {
		const row = canvasElement.querySelector<HTMLElement>('[data-space="rowGap"]')
		await expect(row?.getBoundingClientRect().width).toBe(14)
	},
}

export const Radii: Story = {
	tags: ["visual"],
	render: () => (
		<div className="grid grid-cols-2 gap-md sm:grid-cols-3">
			{RADII.map(([name, cls, use]) => (
				<figure key={name} className="flex flex-col gap-xs">
					<span className={`${cls} h-20 bg-card shadow-hairline`} />
					<figcaption className="text-caption">
						{name} {name in radius ? `· ${radius[name as keyof typeof radius]}px` : ""}
						<span className="block text-label-secondary">{use}</span>
					</figcaption>
				</figure>
			))}
		</div>
	),
}

export const Elevation: Story = {
	tags: ["visual"],
	render: () => (
		<div className="grid grid-cols-1 gap-xl bg-background p-lg sm:grid-cols-3">
			{ELEVATION.map(([name, cls, use]) => (
				<figure key={name} className="flex flex-col gap-sm">
					<span className={`${cls} h-20 rounded-card bg-card`} />
					<figcaption className="text-caption">
						{name}
						<span className="block text-label-secondary">{use}</span>
					</figcaption>
				</figure>
			))}
		</div>
	),
}

/** Glass chrome over content. Solid card when the person asks for reduced transparency, or when
 * the browser has no backdrop-filter (the native Reduce Transparency regime). */
export const Materials: Story = {
	tags: ["visual"],
	render: () => (
		<div className="relative h-56 max-w-xl overflow-hidden rounded-card bg-surface">
			<div className="flex flex-col gap-xs p-lg text-body">
				{["Lemony chickpea stew", "Roast squash, feta, chilli", "Ciorbă de perișoare"].map((t) => (
					<p key={t} className="rounded-row bg-card px-md py-sm shadow-hairline">
						{t}
					</p>
				))}
			</div>
			<div className="material-chrome absolute inset-x-lg bottom-lg flex h-14 items-center justify-center rounded-capsule shadow-bar">
				<span className="text-tab">material-chrome</span>
			</div>
			<div className="material-sheet absolute inset-y-0 right-0 flex w-40 items-center justify-center shadow-pop">
				<span className="text-tab">material-sheet</span>
			</div>
		</div>
	),
}
