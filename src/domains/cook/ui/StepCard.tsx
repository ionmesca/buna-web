// One step on the Cook wheel (native CookStepsList.cardBody, recipe-proto v1 .ck-card). Every card
// is drawn at full content so no card changes height when it becomes current; the current one is
// paint only: full ink, the warm surface and a soft shadow, 200 ms (150 ms with reduced motion).
// Others sit at 45% ink (80% when more contrast is asked for) and go to their step on a tap.
import type { CookStep } from "@/backend/schemas/cook"
import { cn } from "@/design-system/cn"
import { IngredientThumb } from "@/design-system/components/IngredientThumb"
import { Icon } from "@/design-system/icons/Icon"
import type { Chip } from "./ingredients"

export interface StepCardProps {
	step: CookStep
	index: number
	current: boolean
	chips: Chip[]
	onSelect: (index: number) => void
	cardRef: (el: HTMLElement | null) => void
}

const CARD = cn(
	"relative rounded-panel px-lg pt-lg pb-xl",
	"transition-[opacity,background-color,box-shadow] duration-(--dur-color) ease-out motion-reduce:duration-(--dur-press)",
)

export function StepCard({ step, index, current, chips, onSelect, cardRef }: StepCardProps) {
	const n = index + 1
	const body = (
		<>
			<p className="text-subtitle-strong text-label-primary">Step {n}</p>
			{step.imageUrl ? (
				<img
					src={step.imageUrl}
					alt=""
					className="mt-md h-[150px] w-full rounded-row object-cover shadow-image-outline"
				/>
			) : null}
			<p className="mt-[10px] text-pretty font-semibold text-[calc(var(--type-unit)*1.375)] text-label-primary leading-[calc(var(--type-unit)*1.75)] tracking-[-0.003em] desktop:text-[calc(var(--type-unit)*1.75)] desktop:leading-[calc(var(--type-unit)*2.25)]">
				{step.text}
			</p>
			<StepChips chips={chips} />
			{step.equipment?.length ? (
				<p className="mt-md flex items-start gap-[10px] text-subtitle text-label-secondary">
					<Icon name="equipment" className="mt-0.5" />
					<span>{step.equipment.join(" · ")}</span>
				</p>
			) : null}
			{step.tip ? (
				<p className="mt-md flex items-start gap-[10px] text-subtitle text-label-secondary">
					<span
						aria-hidden
						className="mx-1.5 mt-[8px] size-[5px] shrink-0 rounded-full bg-current"
					/>
					<span>{step.tip}</span>
				</p>
			) : null}
		</>
	)
	if (current)
		return (
			<li
				ref={cardRef}
				aria-current="step"
				aria-label={`Current step ${n}`}
				data-step={index}
				className={cn(CARD, "bg-surface shadow-card-lift")}
			>
				{body}
			</li>
		)
	return (
		<li ref={cardRef} data-step={index} className="list-none">
			{/* biome-ignore lint/a11y/useSemanticElements: a whole card is the target; the wheel's keys move between steps */}
			<div
				role="button"
				tabIndex={-1}
				aria-label={`Step ${n}. ${step.text}`}
				onClick={() => onSelect(index)}
				onKeyDown={(event) => {
					if (event.key === "Enter") onSelect(index)
				}}
				className={cn(CARD, "cursor-pointer opacity-45 contrast-more:opacity-80")}
			>
				{body}
			</div>
		</li>
	)
}

/**
 * Ingredient chips: a photo or glyph, the name and the amount (native StepIngredientChips). Every
 * chip keeps its face however many the step has; the run wraps instead.
 */
function StepChips({ chips }: { chips: Chip[] }) {
	if (!chips.length) return null
	return (
		<ul aria-label="Ingredients for this step" className="mt-[14px] flex flex-wrap gap-sm">
			{chips.map((chip) => (
				<li
					key={chip.key}
					className={cn(
						"inline-flex h-9 max-w-full items-center gap-sm whitespace-nowrap rounded-row bg-card pr-md text-subtitle text-label-primary shadow-hairline",
						chip.ingredient ? "pl-1.5" : "pl-md",
					)}
				>
					{chip.ingredient ? (
						<IngredientThumb
							size={24}
							category={chip.ingredient.category}
							imageUrl={chip.ingredient.imageUrl}
						/>
					) : null}
					<span className="truncate">{chip.name}</span>
					{chip.amount ? <span className="tabular text-label-secondary">{chip.amount}</span> : null}
				</li>
			))}
		</ul>
	)
}
