import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect, userEvent } from "storybook/test"
import { IconButton } from "./IconButton"

const meta = {
	title: "Components/IconButton",
	component: IconButton,
	args: { icon: "more", "aria-label": "More actions" },
} satisfies Meta<typeof IconButton>

export default meta
type Story = StoryObj<typeof meta>

// @ts-expect-error aria-label is required: an icon-only button needs a name.
void (() => <IconButton icon="close" />)

export const Content: Story = {
	args: { icon: "edit", "aria-label": "Edit", register: "content" },
	play: async ({ canvas }) => {
		const button = canvas.getByRole("button", { name: "Edit" })
		await expect(button).toBeVisible()
		await expect(button).not.toHaveAttribute("aria-pressed")
	},
}

export const Chrome: Story = {
	args: { icon: "share", "aria-label": "Share", register: "chrome" },
}

/** Every register, size and shape, at rest and disabled. */
export const Matrix: Story = {
	tags: ["visual"],
	render: () => (
		<div className="grid w-max grid-cols-[auto_repeat(4,max-content)] items-center gap-md text-caption text-label-secondary">
			<span />
			<span>touch circle</span>
			<span>touch chip</span>
			<span>desktop circle</span>
			<span>disabled</span>
			{(["content", "chrome"] as const).map((register) => (
				<div key={register} className="contents">
					<span>{register}</span>
					<IconButton icon="add" aria-label={`Add (${register})`} register={register} />
					<IconButton
						icon="filter"
						aria-label={`Filter (${register})`}
						register={register}
						shape="chip"
					/>
					<IconButton
						icon="close"
						aria-label={`Close (${register})`}
						register={register}
						size="desktop"
					/>
					<IconButton
						icon="delete"
						aria-label={`Delete (${register})`}
						register={register}
						disabled
					/>
				</div>
			))}
		</div>
	),
}

function ToggleDemo() {
	const [on, setOn] = useState(false)
	return (
		<IconButton
			icon="bookmark"
			aria-label="Save recipe"
			register="chrome"
			active={on}
			onClick={() => setOn((v) => !v)}
		/>
	)
}

/** A toggle: Fill glyph and aria-pressed when on. Pointer and keyboard both flip it. */
export const Toggle: Story = {
	render: () => <ToggleDemo />,
	play: async ({ canvas }) => {
		const button = canvas.getByRole("button", { name: "Save recipe" })
		await expect(button).toHaveAttribute("aria-pressed", "false")
		await userEvent.click(button)
		await expect(button).toHaveAttribute("aria-pressed", "true")
		await expect(button.querySelector("[data-active]")).not.toBeNull()
		button.focus()
		await userEvent.keyboard("{Enter}")
		await expect(button).toHaveAttribute("aria-pressed", "false")
		await userEvent.keyboard(" ")
		await expect(button).toHaveAttribute("aria-pressed", "true")
	},
}

function DisabledDemo() {
	const [count, setCount] = useState(0)
	return (
		<div className="flex items-center gap-md">
			<IconButton icon="add" aria-label="Add one" disabled onClick={() => setCount((c) => c + 1)} />
			<output className="tabular text-body">{count}</output>
		</div>
	)
}

/** Disabled: no press, no hover, static 40% ink; a click does nothing. */
export const Disabled: Story = {
	render: () => <DisabledDemo />,
	play: async ({ canvas }) => {
		const button = canvas.getByRole("button", { name: "Add one" })
		await expect(button).toBeDisabled()
		await userEvent.click(button, { pointerEventsCheck: 0 })
		await expect(canvas.getByRole("status")).toHaveTextContent("0")
	},
}
