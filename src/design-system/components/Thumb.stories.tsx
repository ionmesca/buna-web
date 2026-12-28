import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, waitFor } from "storybook/test"
import { Thumb } from "./Thumb"

// Any picture will do; this one ships with the app.
const PHOTO = "/art/still-lifes/bread.webp"

const meta = {
	title: "Components/Thumb",
	component: Thumb,
	args: { src: PHOTO, alt: "", size: 64 },
} satisfies Meta<typeof Thumb>

export default meta
type Story = StoryObj<typeof meta>

/** A photo; no photo (a clean plate); a photo that fails (the plate at once); and the three radii. */
export const States: Story = {
	tags: ["visual"],
	render: () => (
		<div className="flex flex-col gap-xl">
			<div className="flex flex-wrap items-center gap-md">
				<Thumb src={PHOTO} alt="A plate on a table" size={64} />
				<Thumb src={null} alt="" size={64} />
				<Thumb src="/art/missing-photo.webp" alt="" size={64} />
			</div>
			<div className="flex flex-wrap items-end gap-md">
				<Thumb src={PHOTO} alt="" size={44} radius="chip" />
				<Thumb src={PHOTO} alt="" size={64} radius="row" />
				<Thumb src={null} alt="" size={120} radius="card" />
			</div>
		</div>
	),
	play: async ({ canvasElement, canvas }) => {
		await expect(canvas.getByRole("img", { name: "A plate on a table" })).toBeInTheDocument()
		// The failed photo falls back to the plate. The browser asks for it lazily and the miss
		// has to come back first, which on a busy machine takes longer than the default second.
		await waitFor(
			() => expect(canvasElement.querySelectorAll('img[src*="table/plate"]')).toHaveLength(3),
			{ timeout: 5000 },
		)
	},
}
