import type { Meta, StoryObj } from "@storybook/react-vite"
import { AISLES } from "../art/aisles"
import { IngredientThumb } from "./IngredientThumb"

const photo = "/art/still-lifes/lemon.webp"

const meta = {
	title: "Components/IngredientThumb",
	component: IngredientThumb,
	args: { category: "produce" },
} satisfies Meta<typeof IngredientThumb>

export default meta
type Story = StoryObj<typeof meta>

/** Every aisle, an ingredient with no aisle, a photo, a photo that fails, checked off. */
export const Matrix: Story = {
	tags: ["visual"],
	render: () => (
		<div className="flex flex-col gap-md">
			{[24, 32, 40].map((size) => (
				<div key={size} className="flex flex-wrap items-center gap-sm">
					{AISLES.map((aisle) => (
						<IngredientThumb key={aisle.id} size={size} category={aisle.id} />
					))}
					<IngredientThumb size={size} />
					<IngredientThumb size={size} category="produce" imageUrl={photo} />
					<IngredientThumb size={size} category="produce" imageUrl="/missing.webp" />
					<IngredientThumb size={size} category="produce" imageUrl={photo} dimmed />
					<IngredientThumb size={size} category="produce" imageUrl={photo} bare />
					<IngredientThumb size={size} category="produce" bare />
					<IngredientThumb size={size} icon="equipment" bare />
				</div>
			))}
		</div>
	),
}
