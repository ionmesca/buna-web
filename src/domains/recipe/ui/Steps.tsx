// Steps and Good to know (native RecipeBody.stepsSection / goodToKnowSection): one calm column,
// no rules between steps, a number chip (or the step's photo), and the step's timers as read-only
// fact chips. A duration printed in a recipe is a fact here; Cook is where timers start.
import { useState } from "react"
import { FadeImage, ImageFrame } from "@/design-system/components/DishPlate"
import { Icon } from "@/design-system/icons/Icon"
import { formatDuration } from "@/lib/duration"
import type { Recipe } from "../data"

type Step = Recipe["steps"][number]

const minutesLabel = (minutes: number) =>
	Number.isInteger(minutes)
		? formatDuration(minutes)
		: `${Math.floor(minutes)} min ${Math.round((minutes % 1) * 60)} sec`

/** The number chip, on the page and in the editor. The step says its number to a screen reader. */
export function StepNumber({ children }: { children: number }) {
	return (
		<span
			aria-hidden
			className="grid min-h-[25px] min-w-[25px] place-items-center rounded-full bg-muted text-[11px] font-bold text-label-secondary tabular"
		>
			{children}
		</span>
	)
}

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

function StepRow({ step }: { step: Step }) {
	const number = step.index + 1
	return (
		<li className="flex items-start gap-md py-lg">
			{step.imageUrl ? <StepPhoto src={step.imageUrl} /> : <StepNumber>{number}</StepNumber>}
			<div className="flex min-w-0 flex-1 flex-col items-start gap-sm">
				<p className="max-w-(--measure-prose) text-reading text-pretty text-label-primary">
					<span className="sr-only">Step {number}. </span>
					{step.text}
				</p>
				{step.timers.map((timer) => (
					<span
						key={timer.id}
						className="inline-flex items-center gap-xs rounded-capsule bg-muted px-sm py-xs text-caption font-semibold text-label-secondary tabular"
					>
						<Icon name="timer" />
						<span className="sr-only">Timer, </span>
						{minutesLabel(timer.minutes)}
					</span>
				))}
			</div>
		</li>
	)
}

export function Steps({ recipe }: { recipe: Recipe }) {
	if (recipe.steps.length === 0) return null
	return (
		<section aria-labelledby="read-steps" className="flex flex-col gap-sm">
			<h2 id="read-steps" className="text-row-title text-label-primary">
				Steps
			</h2>
			<ol className="flex flex-col">
				{recipe.steps.map((step) => (
					<StepRow key={step.index} step={step} />
				))}
			</ol>
		</section>
	)
}

export function GoodToKnow({ tips }: { tips: readonly string[] }) {
	if (tips.length === 0) return null
	return (
		<section aria-labelledby="read-tips" className="flex flex-col gap-md">
			<h2 id="read-tips" className="text-row-title text-label-primary">
				Good to know
			</h2>
			<ul className="flex flex-col gap-sm">
				{tips.map((tip) => (
					<li key={tip} className="flex items-start gap-sm text-reading text-label-primary">
						<span className="flex h-[1lh] items-center text-label-secondary">
							<Icon name="aiMark" size="sm" />
						</span>
						<span className="max-w-(--measure-prose) text-pretty">{tip}</span>
					</li>
				))}
			</ul>
		</section>
	)
}
