// The table on the sign-in page, one story for each thing it does. The words beside it are the real
// frame's; the form is in "Session/Hosted sign-in".
import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, waitFor } from "storybook/test"
import { Field } from "./fields"
import { SignInPage } from "./SignInPage"

const dishesOn = (canvasElement: HTMLElement) =>
	canvasElement.querySelectorAll(".si-dish[data-on]").length

/** Whose eyes are open, once for each eye. */
const openEyes = (canvasElement: HTMLElement) =>
	Array.from(canvasElement.querySelectorAll<HTMLElement>(".si-eye"))
		.filter((eye) => getComputedStyle(eye).scale === "none")
		.map((eye) => eye.closest<HTMLElement>("[data-guest]")?.dataset.guest)

const meta = {
	title: "Session/Sign-in table",
	component: SignInPage,
	parameters: { layout: "fullscreen" },
	args: {
		mood: { served: 0, mailed: false, refusals: 0, eyes: "open" },
		children: <Field label="Email" type="email" defaultValue="" />,
	},
} satisfies Meta<typeof SignInPage>
export default meta
type Story = StoryObj<typeof meta>

/** Nobody has come yet. The guests look at the pointer; a press makes one hop. */
export const Waiting: Story = {
	play: async ({ canvas, canvasElement }) => {
		await expect(canvas.getByRole("heading", { name: "Your kitchen, planned" })).toBeVisible()
		await expect(dishesOn(canvasElement)).toBe(0)
	},
}

/** Somebody writes their address: everyone leans over and follows the letters. */
export const Typing: Story = {
	play: async ({ canvas, canvasElement, userEvent }) => {
		await userEvent.type(canvas.getByLabelText("Email"), "ana@example.com")
		await expect(canvasElement.querySelector(".si-stage")).toHaveAttribute("data-leaning")
	},
}

/** The code is in the mail: forks knock, the snail has left home. */
export const Mailed: Story = {
	args: { titled: false, mood: { served: 0, mailed: true, refusals: 0, eyes: "open" } },
	play: async ({ canvasElement }) => {
		await expect(canvasElement.querySelector(".si-stage")).toHaveAttribute("data-snail", "coming")
	},
}

/** Four digits, four dishes. */
export const FourDigits: Story = {
	args: { titled: false, mood: { served: 4, mailed: true, refusals: 0, eyes: "open" } },
	play: async ({ canvasElement }) => {
		await expect(dishesOn(canvasElement)).toBe(4)
	},
}

/** On the way in: six dishes, and even the snail has made it. */
export const Served: Story = {
	args: { titled: false, mood: { served: 6, mailed: true, refusals: 0, eyes: "open" } },
	play: async ({ canvasElement }) => {
		await expect(dishesOn(canvasElement)).toBe(6)
		await expect(canvasElement.querySelector(".si-stage")).toHaveAttribute("data-snail", "here")
	},
}

/** A password is private. */
export const EyesShut: Story = {
	args: { mood: { served: 0, mailed: false, refusals: 0, eyes: "shut" } },
	play: async ({ canvasElement }) => {
		await waitFor(() => expect(openEyes(canvasElement)).toEqual([]))
	},
}

/** Shown, two of them look with one eye. */
export const Peeking: Story = {
	args: { mood: { served: 0, mailed: false, refusals: 0, eyes: "peek" } },
	play: async ({ canvasElement }) => {
		await waitFor(() => expect(openEyes(canvasElement)).toEqual(["sheep", "rabbit"]))
	},
}

/** Every picture on the table exists. */
export const Pictures: Story = {
	args: { mood: { served: 6, mailed: true, refusals: 0, eyes: "open" } },
	play: async ({ canvasElement }) => {
		const pictures = Array.from(canvasElement.querySelectorAll<HTMLImageElement>(".si-scene img"))
		await expect(pictures.length).toBeGreaterThan(12)
		await waitFor(() => {
			for (const picture of pictures) expect(picture.naturalWidth, picture.src).toBeGreaterThan(0)
		})
	},
}
