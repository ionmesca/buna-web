import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect, fn, userEvent } from "storybook/test"
import { AttachmentStrip } from "./AttachmentStrip"

// Any picture will do; these are Plate Studio shots that ship with the app.
const PHOTOS = [
	"/art/plates/coupe-edge-ink-512.webp",
	"/art/plates/bowl-rimdots-tomato-512.webp",
	"/art/plates/bowl-wave-onion-512.webp",
]

const meta = {
	title: "Components/AttachmentStrip",
	component: AttachmentStrip,
	args: { items: [{ id: "a", src: PHOTOS[0] as string }] },
} satisfies Meta<typeof AttachmentStrip>

export default meta
type Story = StoryObj<typeof meta>

/** Chat's one staged photo: a ✕ to remove it, and no add tile (Chat takes one per message). */
export const OnePhoto: Story = {
	args: { onRemove: fn() },
	play: async ({ args, canvas }) => {
		await expect(canvas.getByRole("img", { name: "Photo 1 of 1" })).toBeInTheDocument()
		await userEvent.click(canvas.getByRole("button", { name: "Remove photo 1 of 1" }))
		await expect(args.onRemove).toHaveBeenCalledWith("a")
	},
}

/** Room for more: the dashed add tile follows the photos. Removing one takes its tile away. */
export const RoomForMore: Story = {
	render: () => {
		const [items, setItems] = useState(PHOTOS.map((src, i) => ({ id: String(i), src })))
		return (
			<AttachmentStrip
				items={items}
				onRemove={(id) => setItems((all) => all.filter((item) => item.id !== id))}
				add={{ label: "Attach another", onAdd: () => {} }}
			/>
		)
	},
	play: async ({ canvas }) => {
		await expect(canvas.getByRole("button", { name: "Attach another" })).toBeVisible()
		await userEvent.click(canvas.getByRole("button", { name: "Remove photo 2 of 3" }))
		await expect(canvas.getAllByRole("img")).toHaveLength(2)
	},
}

/** Nothing chosen yet: only the add tile, so one tap opens the picker. */
export const Empty: Story = {
	args: { items: [], add: { label: "Choose a photo", onAdd: fn() } },
	play: async ({ args, canvas }) => {
		await userEvent.click(canvas.getByRole("button", { name: "Choose a photo" }))
		await expect(args.add?.onAdd).toHaveBeenCalled()
	},
}

/** Recipe Import's one PDF: the document glyph and its name, no add tile (one PDF per import). */
export const OneDocument: Story = {
	args: { items: [{ id: "d", document: true, name: "Grandma's soups.pdf" }], onRemove: fn() },
	play: async ({ args, canvas }) => {
		await expect(canvas.getByRole("img", { name: "Grandma's soups.pdf" })).toBeVisible()
		await userEvent.click(canvas.getByRole("button", { name: "Remove Grandma's soups.pdf" }))
		await expect(args.onRemove).toHaveBeenCalledWith("d")
	},
}

/** Two photos picked, the second still being prepared: its place is held, so the row never jumps. */
export const Preparing: Story = {
	args: {
		items: [
			{ id: "a", src: PHOTOS[0] as string },
			{ id: "b", waiting: true },
		],
		onRemove: fn(),
	},
	play: async ({ canvas }) => {
		await expect(canvas.getByRole("img", { name: "Photo 2 of 2" })).toBeVisible()
		await expect(canvas.getAllByRole("button")).toHaveLength(1)
	},
}

/** On their way: every tile works, and none can leave. */
export const Sending: Story = {
	args: {
		items: [
			...PHOTOS.map((src) => ({ id: src, src })),
			{ id: "d", document: true, name: "Soups.pdf" },
		],
		sending: true,
	},
	play: async ({ canvas }) => {
		await expect(canvas.getByRole("list", { name: "Attached" })).toHaveAttribute(
			"aria-busy",
			"true",
		)
	},
}
