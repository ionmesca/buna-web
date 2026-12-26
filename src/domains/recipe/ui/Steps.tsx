// Steps and Good to know (native RecipeBody.stepsSection / goodToKnowSection): one calm column,
// no rules between steps, a number chip (or the step's photo), the food each step uses with its
// amount, its timers with what each is for, and its tip. A timer printed in a recipe is a fact here;
// Cook is where timers start.
import { useState } from "react"
import { FadeImage, ImageFrame } from "@/design-system/components/FadeImage"
import { IngredientThumb } from "@/design-system/components/IngredientThumb"
import { StepNumber } from "@/design-system/components/StepNumber"
import { TipNote } from "@/design-system/components/TipNote"
import { Icon } from "@/design-system/icons/Icon"
import type { UnitsLens } from "@/domains/measure"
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

function StepFood({ recipe, step, lens, scale }: { recipe: Recipe; step: Step } & Reading) {
	const uses = stepIngredients(recipe, step)
	if (uses.length === 0) return null
	return (
		<ul aria-label="Ingredients for this step" className="flex flex-wrap gap-x-lg gap-y-sm">
			{uses.map(({ ingredient, shared }) => {
				const amount = amountText(ingredient, lens, scale)
				return (
					<li
						key={ingredient.index}
						className="inline-flex max-w-full items-center gap-xs text-subtitle text-label-primary"
					>
						<IngredientThumb
							bare
							size={26}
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
				<p className="max-w-(--measure-prose) text-reading leading-prose text-pretty text-label-primary">
					<span className="sr-only">Step {number}. </span>
					{step.text}
				</p>
				<StepFood recipe={recipe} step={step} {...reading} />
				{step.timers.map((timer) => (
					<p
						key={timer.id}
						className="flex max-w-full items-start gap-1.5 text-subtitle text-label-primary"
					>
						<Icon name="timer" className="shrink-0 text-body" />
						<span className="sr-only">Timer, {timer.label}</span>
						<span>
							<span aria-hidden>{shown.get(timer.label)}</span>{" "}
							<span className="font-semibold whitespace-nowrap tabular">
								{formatDurationRange(timer.fromMinutes, timer.minutes)}
							</span>
						</span>
					</p>
				))}
				{step.tip ? (
					<TipNote>
						<p>{step.tip}</p>
					</TipNote>
				) : null}
			</div>
		</li>
	)
}

export function Steps({ recipe, lens, scale }: { recipe: Recipe } & Reading) {
	if (recipe.steps.length === 0) return null
	const shown = shownTimerNames(recipe.steps.flatMap((step) => step.timers.map((t) => t.label)))
	return (
		<section aria-labelledby="read-steps" className="flex flex-col gap-xl">
			<h2 id="read-steps" className={HEADING}>
				Steps
			</h2>
			<ol className="flex flex-col gap-9">
				{recipe.steps.map((step) => (
					<StepRow key={step.index} {...{ recipe, step, shown, lens, scale }} />
				))}
			</ol>
		</section>
	)
}

export function GoodToKnow({ tips }: { tips: readonly string[] }) {
	if (tips.length === 0) return null
	return (
		<section aria-labelledby="read-tips" className="flex flex-col gap-md">
			<h2 id="read-tips" className={HEADING}>
				Good to know
			</h2>
			<TipNote>
				{tips.map((tip) => (
					<p key={tip}>{tip}</p>
				))}
			</TipNote>
		</section>
	)
}
