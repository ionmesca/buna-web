import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, waitFor } from "storybook/test"
import { FadeImage, ImageFrame } from "./FadeImage"

const PHOTO = "/art/plates/bowl-rimdots-tomato-512.webp"

const meta = {
	title: "Components/FadeImage",
	component: FadeImage,
	args: { src: PHOTO, alt: "A plate" },
	decorators: [
		(Story) => (
			<ImageFrame className="aspect-[4/3] w-60 rounded-card">
				<Story />
			</ImageFrame>
		),
	],
} satisfies Meta<typeof FadeImage>

export default meta
type Story = StoryObj<typeof meta>

/** Fades in once decoded, over the shimmer. */
export const Arrived: Story = {
	play: async ({ canvas, canvasElement }) => {
		await expect(canvas.getByRole("img", { name: "A plate" })).toBeInTheDocument()
		await waitFor(() => expect(canvasElement.querySelector("[data-shimmer]")).toBeNull())
	},
}

/** Its own stand-in instead of the shimmer, as a person's letter has. */
export const Waiting: Story = {
	args: {
		loading: "lazy",
		waiting: (
			<span className="absolute inset-0 grid place-items-center text-room-title text-label-secondary">
				A
			</span>
		),
	},
}
