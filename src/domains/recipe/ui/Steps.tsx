// Steps and Good to know (native RecipeBody.stepsSection / goodToKnowSection): one calm column,
// no rules between steps, a number chip (or the step's photo), the food each step uses with its
// amount, its timers with what each is for, and its tip. A timer printed in a recipe is a fact here;
// Cook is where timers start.
import { useState } from "react"
import { FadeImage, ImageFrame } from "@/design-system/components/FadeImage"
import { IngredientThumb } from "@/design-system/components/IngredientThumb"
import { LinkedText } from "@/design-system/components/LinkedText"
import { StepNumber } from "@/design-system/components/StepNumber"
import { TipNote } from "@/design-system/components/TipNote"
import { Icon } from "@/design-system/icons/Icon"
import { stepWords, type UnitsLens } from "@/domains/measure"
import { formatDurationRange } from "@/lib/duration"
import { shownTimerNames } from "@/lib/timer-name"
import type { Recipe } from "../data"
import { stepIngredients } from "../rules"
import { amountText } from "./Ingredients"
import { HEADING } from "./look"

type Step = Recipe["steps"][number]

/** A step is not a dish, so a photo that fails leaves the calm frame, never a plate (native). */
function StepPhoto({ src }: { src: string }) {
	const [failed, setFailed] = useState<string>()
	return (
		<ImageFrame className="size-[54px] rounded-row">
			{failed === src ? null : (
				<FadeImage key={src} src={src} alt="" loading="lazy" onError={() => setFailed(src)} />
			)}
		</ImageFrame>
	)
}

interface Reading {
	lens: UnitsLens
	scale: number
}

/** A step's words in the servings and units chosen above, and whether an amount in them stayed. */
function read(text: string, recipe: Recipe, step: Step, reading: Reading) {
	const uses = stepIngredients(recipe, step).flatMap(({ ingredient }) =>
		ingredient.amount === undefined ? [] : [{ ...ingredient, value: ingredient.amount }],
	)
	return stepWords(text, uses, reading)
}

/** What a step uses and how long it takes, in the same quiet pill. */
const PILL =
	"inline-flex min-h-9 max-w-full items-center gap-xs rounded-[18px] bg-muted py-1 pr-md pl-1.5 text-subtitle text-label-primary"

function StepFood({ recipe, step, lens, scale }: { recipe: Recipe; step: Step } & Reading) {
	const uses = stepIngredients(recipe, step)
	if (uses.length === 0) return null
	return (
		<ul aria-label="Ingredients for this step" className="flex max-w-full flex-wrap gap-sm">
			{uses.map(({ ingredient, shared }) => {
				const amount = amountText(ingredient, lens, scale)
				return (
					<li key={ingredient.index} className={PILL}>
						<IngredientThumb
							bare
							size={28}
							category={ingredient.category}
							imageUrl={ingredient.imageUrl}
						/>
						<span className="truncate">{ingredient.label}</span>
						{amount ? (
							<span className="shrink-0 text-label-secondary tabular">
								{shared ? `${amount} in all` : amount}
							</span>
						) : null}
					</li>
				)
			})}
		</ul>
	)
}

interface StepRowProps extends Reading {
	recipe: Recipe
	step: Step
	/** The timers' short names, by whole name. */
	shown: ReadonlyMap<string, string>
}

function StepRow({ recipe, step, shown, ...reading }: StepRowProps) {
	const number = step.index + 1
	return (
		<li className="flex items-start gap-md">
			{step.imageUrl ? (
				<StepPhoto src={step.imageUrl} />
			) : (
				<StepNumber className="size-[2.125rem] text-subtitle-strong">{number}</StepNumber>
			)}
			<div className="flex min-w-0 flex-1 flex-col items-start gap-md pt-1">
				<p className="max-w-(--measure-prose) text-reading leading-prose text-pretty text-label-primary [overflow-wrap:anywhere]">
					<span className="sr-only">Step {number}. </span>
					<LinkedText>{read(step.text, recipe, step, reading).text}</LinkedText>
				</p>
				{step.ingredientIndices.length > 0 || step.timers.length > 0 ? (
					<div className="flex max-w-full flex-col items-start gap-sm">
						<StepFood recipe={recipe} step={step} {...reading} />
						{step.timers.map((timer) => (
							<p key={timer.id} className={PILL}>
								{/* As wide as a food's picture, so the names under a step start on one line. */}
								<span className="grid w-7 shrink-0 place-items-center text-body">
									<Icon name="timer" />
								</span>
								<span className="sr-only">Timer, {timer.label}</span>
								<span>
									<span aria-hidden>{shown.get(timer.label)}</span>{" "}
									<span className="ml-0.5 font-semibold whitespace-nowrap tabular">
										{formatDurationRange(timer.fromMinutes, timer.minutes)}
									</span>
								</span>
							</p>
						))}
					</div>
				) : null}
				{step.tip ? (
					<TipNote>
						<p>
							<LinkedText>{read(step.tip, recipe, step, reading).text}</LinkedText>
						</p>
					</TipNote>
				) : null}
			</div>
		</li>
	)
}

export function Steps({ recipe, lens, scale }: { recipe: Recipe } & Reading) {
	if (recipe.steps.length === 0) return null
	const shown = shownTimerNames(recipe.steps.flatMap((step) => step.timers.map((t) => t.label)))
	const reading = { lens, scale }
	const kept =
		scale !== 1 &&
		recipe.steps.some((step) =>
			[step.text, step.tip ?? ""].some((text) => read(text, recipe, step, reading).kept),
		)
	return (
		<section aria-labelledby="read-steps" className="flex flex-col gap-xl">
			<h2 id="read-steps" className={HEADING}>
				Steps
			</h2>
			{kept ? (
				<p className="-mt-md text-subtitle text-pretty text-label-secondary">
					The amounts are for {Math.round(recipe.servings * scale)}. Other numbers in the steps are
					still for {recipe.servings}.
				</p>
			) : null}
			<ol className="flex flex-col gap-9">
				{recipe.steps.map((step) => (
					<StepRow key={step.index} {...{ recipe, step, shown, lens, scale }} />
				))}
			</ol>
		</section>
	)
}

export function GoodToKnow({ tips, lens }: { tips: readonly string[]; lens: UnitsLens }) {
	if (tips.length === 0) return null
	return (
		<section aria-labelledby="read-tips" className="flex flex-col gap-md">
			<h2 id="read-tips" className={HEADING}>
				Good to know
			</h2>
			<TipNote>
				{tips.map((tip) => (
					<p key={tip}>
						<LinkedText>{stepWords(tip, [], { lens, scale: 1 }).text}</LinkedText>
					</p>
				))}
			</TipNote>
		</section>
	)
}
