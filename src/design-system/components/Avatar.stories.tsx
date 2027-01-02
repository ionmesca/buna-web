import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, waitFor } from "storybook/test"
import { personPhoto } from "../../../fixtures/household/demo/photos"
import { ANIMALS, FACES } from "../art/people"
import { Avatar } from "./Avatar"

const meta = {
	title: "Components/Avatar",
	component: Avatar,
	args: { name: "Ana" },
} satisfies Meta<typeof Avatar>
export default meta
type Story = StoryObj<typeof meta>

/** A photo, no photo, a photo that fails, and nobody named yet, at the sizes the app uses. */
export const Overview: Story = {
	render: () => (
		<div className="flex flex-col gap-lg">
			{[24, 40, 58].map((size) => (
				<div key={size} className="flex items-center gap-md">
					<Avatar name="Ana" photo={personPhoto("ana")} size={size} />
					<Avatar name="Chris" size={size} />
					<Avatar name="Mia" photo="data:image/png;base64,broken" size={size} />
					<Avatar name="" size={size} />
				</div>
			))}
		</div>
	),
	play: async ({ canvas, canvasElement }) => {
		await expect(canvas.getAllByText("C")).toHaveLength(3)
		await waitFor(() => expect(canvas.getAllByText("M")).toHaveLength(3))
		// The picture that failed is gone, so no broken image shows through the letter.
		await waitFor(() => expect(canvasElement.querySelectorAll("img")).toHaveLength(3))
	},
}

/** What people go by without a photo of their own: an animal, or a face they took instead. */
export const Pictures: Story = {
	render: () => (
		<div className="flex max-w-lg flex-wrap gap-md">
			{[...ANIMALS, ...FACES].map((picture) => (
				<Avatar key={picture} name="Ana" picture={picture} size={72} />
			))}
			<Avatar name="Ana" photo={personPhoto("ana")} picture="sheep" size={72} />
			<Avatar name="Ana" picture="no-such-picture" size={72} />
		</div>
	),
	play: async ({ canvas, canvasElement }) => {
		// The photo wins over the animal; a picture that isn't there leaves the initial.
		await waitFor(() => expect(canvasElement.querySelectorAll("img")).toHaveLength(21))
		await expect(canvas.getAllByText("A").length).toBeGreaterThan(0)
	},
}
