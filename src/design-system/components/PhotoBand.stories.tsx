import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, waitFor } from "storybook/test"
import { PhotoBand } from "./PhotoBand"
import { StillLife } from "./StillLife"

const meta = {
	title: "Components/PhotoBand",
	component: PhotoBand,
	args: { name: "table-for-four" },
	parameters: { layout: "fullscreen" },
} satisfies Meta<typeof PhotoBand>

export default meta
type Story = StoryObj<typeof meta>

const loaded = (root: HTMLElement) =>
	waitFor(() => {
		for (const photo of root.querySelectorAll("[data-photo-band] img"))
			expect(getComputedStyle(photo).opacity).toBe("1")
	})

/** Joining a household. */
export const TableForFour: Story = {
	tags: ["visual"],
	play: ({ canvasElement }) => loaded(canvasElement),
}

/** A recipe saved. */
export const BasilInLeaf: Story = {
	tags: ["visual"],
	args: { name: "basil-in-leaf" },
	play: ({ canvasElement }) => loaded(canvasElement),
}

/** Cloud Plus just bought. On a card it stands out over the top edge: see Callout's WithPicture. */
export const Pavlova: Story = {
	tags: ["visual"],
	args: { name: "pavlova" },
	play: ({ canvasElement }) => loaded(canvasElement),
}

/** The photo can't load: the fallback takes its place, and nothing moves. */
export const Failed: Story = {
	args: { fallback: <StillLife name="cookbook" /> },
	play: async ({ canvasElement }) => {
		canvasElement.querySelector("img")?.dispatchEvent(new Event("error"))
		await waitFor(() =>
			expect(canvasElement.querySelector("[data-still-life=cookbook]")).not.toBeNull(),
		)
	},
}
