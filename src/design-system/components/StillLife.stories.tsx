import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect, waitFor } from "storybook/test"
import { FOOD_SCENES } from "../art/food-scenes"
import { STILL_LIVES } from "../art/still-lifes"
import { Button } from "../primitives/button"
import { StillLife, type StillLifeName } from "./StillLife"

const meta = {
	title: "Components/StillLife",
	component: StillLife,
	args: { name: "bag", replay: true },
} satisfies Meta<typeof StillLife>

export default meta
type Story = StoryObj<typeof meta>

const SETTLED = Object.keys(STILL_LIVES) as StillLifeName[]
const ACTED = Object.keys(FOOD_SCENES) as StillLifeName[]

function Shelf({ names }: { names: StillLifeName[] }) {
	const [round, setRound] = useState(0)
	return (
		<div className="flex flex-col items-start gap-xl">
			<Button onClick={() => setRound((n) => n + 1)}>Play again</Button>
			<div className="flex w-full flex-wrap items-end gap-xl">
				{names.map((name) => (
					<figure key={`${name}-${round}`} className="flex flex-col items-center gap-sm">
						<StillLife name={name} replay />
						<figcaption className="text-caption text-label-secondary">{name}</figcaption>
					</figure>
				))}
			</div>
		</div>
	)
}

const once = (root: HTMLElement) =>
	root
		.getAnimations({ subtree: true })
		.filter((one) => one.effect?.getTiming().iterations !== Number.POSITIVE_INFINITY)

const settled = (root: HTMLElement) =>
	waitFor(
		() => {
			for (const picture of root.querySelectorAll("[data-still-life]"))
				expect(getComputedStyle(picture).opacity).toBe("1")
			for (const layer of root.querySelectorAll("[data-still-life] img:not([data-sprite])"))
				expect(getComputedStyle(layer).opacity).toBe("1")
			expect(once(root)).toHaveLength(0)
		},
		{ timeout: 8000 },
	)

/** Food that acts the state out. Each plays once; Play again shows them all again. Only the heating
 * kernel goes on, so it is left out of the comparison picture. */
export const Food: Story = {
	tags: ["visual"],
	render: () => <Shelf names={ACTED.filter((name) => name !== "heatingKernel")} />,
	play: ({ canvasElement }) => settled(canvasElement),
}

/** Kitchen things that settle into place. */
export const Things: Story = {
	tags: ["visual"],
	render: () => <Shelf names={SETTLED} />,
	play: ({ canvasElement }) => settled(canvasElement),
}

/** An import being read, and one that waits for its turn. */
export const Heating: Story = {
	render: () => (
		<div className="flex gap-xl">
			<StillLife name="heatingKernel" />
			<StillLife name="heatingKernel" working={false} />
		</div>
	),
}
