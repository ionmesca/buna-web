import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect, waitFor } from "storybook/test"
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

const NAMES = Object.keys(STILL_LIVES) as StillLifeName[]

function Shelf() {
	const [round, setRound] = useState(0)
	return (
		<div className="flex flex-col items-start gap-xl">
			<Button onClick={() => setRound((n) => n + 1)}>Play again</Button>
			<div className="grid w-full grid-cols-[repeat(auto-fill,minmax(176px,1fr))] gap-xl">
				{NAMES.map((name) => (
					<figure key={`${name}-${round}`} className="flex flex-col items-center gap-sm">
						<StillLife name={name} replay />
						<figcaption className="text-caption text-label-secondary">{name}</figcaption>
					</figure>
				))}
			</div>
		</div>
	)
}

/** Every picture. Each settles once; Play again shows them settling. Only the kettle's steam goes on. */
export const Library: Story = {
	tags: ["visual"],
	render: () => <Shelf />,
	play: ({ canvasElement }) =>
		waitFor(
			() => {
				for (const layer of canvasElement.querySelectorAll(
					"[data-still-life] img:not(.animate-steam)",
				))
					expect(getComputedStyle(layer).opacity).toBe("1")
			},
			{ timeout: 5000 },
		),
}
