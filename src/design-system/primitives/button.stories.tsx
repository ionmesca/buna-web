import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, fn } from "storybook/test"
import { Icon } from "../icons/Icon"
import { Button } from "./button"

const meta = {
	title: "Primitives/Button",
	component: Button,
	args: { children: "Add to plan", onClick: fn() },
} satisfies Meta<typeof Button>

export default meta
type Story = StoryObj<typeof meta>

const variants = [
	"affirmative",
	"ordinary",
	"quiet",
	"destructive",
	"chrome",
	"apple",
	"google",
] as const
const labels = {
	affirmative: "Add to plan",
	ordinary: "Undo",
	quiet: "Not now",
	destructive: "Remove",
	chrome: "Cook",
	apple: "Continue with Apple",
	google: "Continue with Google",
} as const

/** Every register at both sizes, at rest and disabled, plus the icon buttons. */
export const Overview: Story = {
	tags: ["visual"],
	render: () => (
		<div className="flex flex-col gap-xl text-label-primary">
			{(["md", "sm"] as const).map((size) => (
				<section key={size} className="flex flex-col gap-sm">
					<h2 className="text-group-label text-label-secondary">Size {size}</h2>
					<div className="flex flex-wrap items-center gap-sm">
						{variants.map((variant) => (
							<Button key={variant} variant={variant} size={size}>
								{labels[variant]}
							</Button>
						))}
					</div>
					<div className="flex flex-wrap items-center gap-sm">
						{variants.map((variant) => (
							<Button key={variant} variant={variant} size={size} disabled>
								{labels[variant]}
							</Button>
						))}
					</div>
				</section>
			))}
			<section className="flex flex-col gap-sm">
				<h2 className="text-group-label text-label-secondary">With a glyph, and icon only</h2>
				<div className="flex flex-wrap items-center gap-sm">
					<Button variant="affirmative">
						<Icon name="play" />
						Start cooking
					</Button>
					<Button variant="ordinary">
						<Icon name="undo" />
						Undo
					</Button>
					<Button variant="chrome" size="icon" aria-label="More">
						<Icon name="more" size="md" />
					</Button>
					<Button variant="ordinary" size="icon" aria-label="Add">
						<Icon name="add" size="md" />
					</Button>
					<Button variant="quiet" size="icon-sm" aria-label="Close">
						<Icon name="close" size="sm" />
					</Button>
				</div>
			</section>
			<section className="flex max-w-sm flex-col gap-sm">
				<h2 className="text-group-label text-label-secondary">Size block, a sheet's main button</h2>
				<Button variant="affirmative" size="block">
					Add
				</Button>
				<Button variant="affirmative" size="block" disabled>
					Add
				</Button>
				<Button variant="ordinary" size="block">
					Done
				</Button>
			</section>
			<section className="flex max-w-sm flex-col overflow-hidden rounded-card bg-card shadow-hairline">
				<Button variant="row">
					Share list
					<Icon name="share" className="text-label-secondary" />
				</Button>
				<Button
					variant="row"
					className="border-t-(length:--hairline) border-divider text-error-ink"
				>
					Remove from plan
				</Button>
			</section>
		</div>
	),
}

export const Affirmative: Story = {
	args: { variant: "affirmative" },
	play: async ({ args, canvas, userEvent }) => {
		const button = canvas.getByRole("button", { name: "Add to plan" })
		await userEvent.click(button)
		await expect(args.onClick).toHaveBeenCalled()
		button.focus()
		await expect(button).toHaveFocus()
	},
}

export const Disabled: Story = {
	args: { variant: "affirmative", disabled: true },
	play: async ({ args, canvas, userEvent }) => {
		const button = canvas.getByRole("button", { name: "Add to plan" })
		await expect(button).toBeDisabled()
		await userEvent.click(button)
		await expect(args.onClick).not.toHaveBeenCalled()
	},
}
