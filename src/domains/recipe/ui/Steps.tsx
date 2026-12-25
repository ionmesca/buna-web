// Steps and Good to know (native RecipeBody.stepsSection / goodToKnowSection): one calm column,
// no rules between steps, a number chip (or the step's photo), and the step's timers as read-only
// fact chips. A duration printed in a recipe is a fact here; Cook is where timers start.
import { ImageFrame } from "@/design-system/components/DishPlate"
import { Icon } from "@/design-system/icons/Icon"
import { formatDuration } from "@/lib/duration"
import type { Recipe } from "../data"

type Step = Recipe["steps"][number]

const minutesLabel = (minutes: number) =>
	Number.isInteger(minutes)
		? formatDuration(minutes)
		: `${Math.floor(minutes)} min ${Math.round((minutes % 1) * 60)} sec`

function StepRow({ step }: { step: Step }) {
	const number = step.index + 1
	return (
		<li className="flex items-start gap-md py-lg">
			{step.imageUrl ? (
				<ImageFrame className="size-[54px] rounded-row">
					<img src={step.imageUrl} alt="" className="absolute inset-0 size-full object-cover" />
				</ImageFrame>
			) : (
				<span
					aria-hidden
					className="grid min-h-[25px] min-w-[25px] place-items-center rounded-full bg-muted text-[11px] font-bold text-label-secondary tabular"
				>
					{number}
				</span>
			)}
			<div className="flex min-w-0 flex-1 flex-col items-start gap-sm">
				<p className="text-body text-pretty text-label-primary">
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
					<li key={tip} className="flex items-start gap-sm text-body text-label-primary">
						<span className="pt-[2px] text-label-secondary">
							<Icon name="aiMark" />
						</span>
						<span className="text-pretty">{tip}</span>
					</li>
				))}
			</ul>
		</section>
	)
}
