import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect, waitFor } from "storybook/test"
import { Button } from "../primitives/button"
import { ImageFrame } from "./FadeImage"
import { PoppedPhoto } from "./PoppedPhoto"

const PHOTO = "/art/photo-bands/basil-in-leaf.webp"

function Tile() {
	const [round, setRound] = useState(0)
	return (
		<div className="flex flex-col items-start gap-xl">
			<ImageFrame className="aspect-[4/3] w-60 rounded-card">
				<PoppedPhoto key={round} src={PHOTO} alt="Basil in leaf" />
			</ImageFrame>
			<Button onClick={() => setRound((n) => n + 1)}>Pop again</Button>
		</div>
	)
}

const meta = {
	title: "Components/PoppedPhoto",
	component: PoppedPhoto,
	args: { src: PHOTO, alt: "Basil in leaf" },
	render: () => <Tile />,
} satisfies Meta<typeof PoppedPhoto>

export default meta
type Story = StoryObj<typeof meta>

/** The kernel waits for the photo, pops, and the photo opens out of it. */
export const Popping: Story = {
	play: ({ canvas }) =>
		waitFor(() => expect(canvas.getByRole("img", { name: "Basil in leaf" })).toBeVisible(), {
			timeout: 5000,
		}),
}
