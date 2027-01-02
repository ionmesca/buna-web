// Beside the steps on a desktop: the ingredients of the part that is on, this step's on a plate and the
// used ones faded, over a field to ask about the step. A question, or an ingredient close up, takes its
// place and gives it back.
import { Icon } from "@/design-system/icons/Icon"
import { partIngredients, placeOf, usedUp } from "../parts"
import { AskPanel, type CookAskProps } from "./CookAsk"
import { IngredientsPanel, type IngredientsPanelProps } from "./IngredientsPanel"
import { linkedIndices } from "./ingredients"

export function CookRail({
	step,
	panel,
	asking,
}: {
	step: number
	panel: IngredientsPanelProps
	asking: CookAskProps
}) {
	const { recipe } = panel
	const { ask } = asking
	const list = (at: number) => (
		<IngredientsPanel
			{...panel}
			only={partIngredients(recipe, at)}
			linked={linkedIndices(recipe, at)}
			used={usedUp(recipe, at)}
			onOpen={(ingredient) => ask.open(step, ingredient)}
		/>
	)
	return (
		<div className="flex w-96 shrink-0 flex-col border-separator border-l-(length:--hairline)">
			{ask.at ? (
				<AskPanel {...asking} at={ask.at} list={list(ask.at.step)} />
			) : (
				<>
					<aside
						aria-label="Ingredients"
						data-scrolls=""
						// biome-ignore lint/a11y/noNoninteractiveTabindex: a scroller must be reachable to be scrolled by key
						tabIndex={0}
						className="no-scrollbar min-h-0 flex-1 overflow-y-auto -outline-offset-2 px-lg pb-lg"
					>
						<h2 className="flex min-h-(--header-height) items-center text-subtitle-strong text-label-primary">
							{placeOf(recipe.steps, step).part ?? "Ingredients"}
						</h2>
						{list(step)}
					</aside>
					{ask.can ? <AskField onPress={() => ask.open(step)} /> : null}
				</>
			)}
		</div>
	)
}

/** Stands where the field comes up, and looks like it: one press to type. */
const AskField = ({ onPress }: { onPress: () => void }) => (
	<div className="shrink-0 px-md pt-xs pb-md">
		<button
			type="button"
			aria-keyshortcuts="A"
			onClick={onPress}
			className="hover-wash flex min-h-13 w-full cursor-text items-center gap-md rounded-capsule bg-card px-lg text-left text-body text-placeholder shadow-hairline"
		>
			<Icon name="camera" size="md" className="text-label-secondary" />
			Ask about this step
		</button>
	</div>
)
