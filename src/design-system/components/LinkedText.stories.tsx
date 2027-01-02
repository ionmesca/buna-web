import type { Meta, StoryObj } from "@storybook/react-vite"
import { LinkedText } from "./LinkedText"

const meta = { title: "Components/LinkedText", component: LinkedText } satisfies Meta<
	typeof LinkedText
>
export default meta

/** An address reads as its site's name; words without one stay words. */
export const InAStep: StoryObj = {
	render: () => (
		<div className="flex max-w-(--measure-prose) flex-col gap-lg text-reading leading-prose text-label-primary">
			<p>
				<LinkedText>
					Fold the dough as shown at https://www.example.com/fold?utm_source=mail. Then let it rest.
				</LinkedText>
			</p>
			<p>
				<LinkedText>Bake at 180 °C until golden.</LinkedText>
			</p>
		</div>
	),
}
