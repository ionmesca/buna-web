import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, waitFor } from "storybook/test"
import { DISH_KINDS, type DishKind } from "../art/plates"
import { DishPlate } from "./DishPlate"

/** One real-looking title per kind; the plate and drawing are read from it. */
const SAMPLE: Record<DishKind, string> = {
	pasta: "Lemon farfalle",
	fish: "Nonna's baked cod",
	greens: "Greek salad",
	soup: "Carrot and ginger soup",
	egg: "Shakshuka",
	bread: "Weekend focaccia",
	spicy: "Harissa chickpeas",
	pancakes: "Banana pancakes",
	pizza: "Margherita pizza",
	skewer: "Chicken souvlaki",
	chicken: "Lemon chicken",
	meat: "Pork chops",
	mushroom: "Mushroom risotto",
	tomato: "Roast tomatoes",
	lemon: "Chicken with lemon",
	unknown: "Sunday ragù",
}

const meta = {
	title: "Components/DishPlate",
	component: DishPlate,
	args: { dish: "Lemon farfalle", size: "card" },
} satisfies Meta<typeof DishPlate>

export default meta
type Story = StoryObj<typeof meta>

/** Every plate the rule can return, as 4:3 cards. A title that names nothing gets the plain plate. */
export const Kinds: Story = {
	tags: ["visual"],
	render: () => (
		<div className="grid grid-cols-2 gap-lg sm:grid-cols-4">
			{DISH_KINDS.map((kind) => (
				<figure key={kind} className="flex flex-col gap-xs">
					<DishPlate dish={SAMPLE[kind]} />
					<figcaption className="text-caption text-label-secondary">
						{SAMPLE[kind]} ({kind})
					</figcaption>
				</figure>
			))}
		</div>
	),
	play: async ({ canvasElement }) => {
		await waitFor(() =>
			expect(canvasElement.querySelectorAll("[data-doodle]")).toHaveLength(DISH_KINDS.length - 1),
		)
	},
}

/** A row's thumb, at the phone's and the desktop's size: every kind reads, and a title that names
 * nothing holds a spoon. */
export const InRows: Story = {
	tags: ["visual"],
	render: () => (
		<div className="flex flex-col gap-xl">
			{["size-14", "size-7 rounded-chip"].map((size) => (
				<div key={size} className="flex flex-wrap gap-md">
					{DISH_KINDS.map((kind) => (
						<DishPlate key={kind} dish={SAMPLE[kind]} size="thumb" className={size} />
					))}
				</div>
			))}
		</div>
	),
	play: async ({ canvasElement }) => {
		await waitFor(() =>
			expect(canvasElement.querySelectorAll("[data-doodle]")).toHaveLength(2 * DISH_KINDS.length),
		)
	},
}

/** Thumb (the small photo, seen from closer up to 80 px), card, and the Read hero. */
export const Sizes: Story = {
	tags: ["visual"],
	render: () => (
		<div className="flex flex-col gap-xl">
			<div className="flex items-center gap-md">
				<DishPlate dish="Lemon farfalle" size="thumb" className="size-11" />
				<DishPlate dish="Lemon farfalle" size="thumb" />
				<DishPlate dish="Lemon farfalle" size="thumb" className="size-24" />
				<DishPlate size="thumb" />
			</div>
			<DishPlate dish="Lemon farfalle" size="card" className="max-w-80" />
			<DishPlate dish="Weekend focaccia" size="hero" className="max-w-180" />
			<DishPlate dish="Weekend focaccia" size="hero" className="aspect-[2/1] max-w-180" />
		</div>
	),
}
