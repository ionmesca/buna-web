// One step on the Cook wheel (native CookStepsList.cardBody). Every card is one element for as long
// as Cook is open, drawn at full content, so nothing is rebuilt and no card changes height when it
// becomes current: being current is paint only, a 200 ms crossfade (150 ms with reduced motion) of
// the warm plate behind it and of its words. The steps around it wear the placeholder ink, which reads
// as "not yet" and still passes 4.5:1 (native dims them to 45%). A tap on one goes there.
import { memo, type ReactNode, useMemo, useState } from "react"
import { cn } from "@/design-system/cn"
import { FadeImage, ImageFrame } from "@/design-system/components/FadeImage"
import { IngredientThumb } from "@/design-system/components/IngredientThumb"
import { TipNote } from "@/design-system/components/TipNote"
import { Icon } from "@/design-system/icons/Icon"
import type { Chip, ReadStep } from "./ingredients"

export interface StepCardProps {
	step: ReadStep
	index: number
	current: boolean
	chips: Chip[]
	/** What must be seen before cooking: it stands over the first step's words. */
	warning?: ReactNode
	onSelect: (index: number) => void
	/** The wheel measures its cards. Stable, so a card is drawn again only when it changes. */
	cardRef: (index: number, el: HTMLElement | null) => void
}

const FADE = "duration-(--dur-color) ease-out motion-reduce:duration-(--dur-press)"
const DIM = "text-placeholder contrast-more:text-label-secondary"
// The plate, the step's words and its photo carry the fade. The small things in the chips change
// with them but at once: a dozen more fades cost frames in the middle of the glide.
const INK = cn(DIM, "group-data-current/step:text-label-primary")
const FADING_INK = cn("transition-[color]", FADE, INK)
/** Words that stay a step quieter. */
const QUIET = cn(DIM, "group-data-current/step:text-label-secondary")
// Larger on the desktop frame, unless the window is as low as a phone on its side. A long step is a
// size down, so it fits the screen it is read on.
const WORDS =
	"text-[calc(var(--type-unit)*1.5625)] leading-[calc(var(--type-unit)*2)] [@media(min-width:43.75rem)_and_(min-height:37.5rem)]:text-[calc(var(--type-unit)*1.75)] [@media(min-width:43.75rem)_and_(min-height:37.5rem)]:leading-[calc(var(--type-unit)*2.25)]"
const LONG_WORDS =
	"text-[calc(var(--type-unit)*1.25)] leading-[calc(var(--type-unit)*1.6875)] [@media(min-width:43.75rem)_and_(min-height:37.5rem)]:text-[calc(var(--type-unit)*1.3125)] [@media(min-width:43.75rem)_and_(min-height:37.5rem)]:leading-[calc(var(--type-unit)*1.875)]"
/** Characters. */
const LONG = 200
const PICTURE = "opacity-45 contrast-more:opacity-80 group-data-current/step:opacity-100"

export const StepCard = memo(function StepCard(props: StepCardProps) {
	const { step, index, current, chips, warning, onSelect, cardRef } = props
	const n = index + 1
	const ref = useMemo(() => (el: HTMLElement | null) => cardRef(index, el), [cardRef, index])
	return (
		<li
			ref={ref}
			data-step={index}
			data-current={current ? "" : undefined}
			aria-current={current ? "step" : undefined}
			aria-label={current ? `Current step ${n}` : undefined}
			className="group/step relative isolate rounded-panel p-lg outline-offset-2 desktop:p-xl group-focus-visible/wheel:data-current:outline-2 group-focus-visible/wheel:data-current:outline-focus-ring"
		>
			<span
				aria-hidden
				className={cn(
					"-z-10 absolute inset-0 rounded-[inherit] bg-muted opacity-0 transition-opacity group-data-current/step:opacity-100",
					FADE,
				)}
			/>
			{/* A step to come is one button with its words as the name; the current one is read in full. */}
			<div aria-hidden={!current} className={cn("flex flex-col gap-md", INK)}>
				{warning ? (
					<div inert={!current} className="empty:hidden">
						{warning}
					</div>
				) : null}
				<p className={cn("tabular font-bold text-caption", FADING_INK)}>Step {n}</p>
				{step.imageUrl ? <StepPhoto src={step.imageUrl} /> : null}
				<p
					className={cn(
						"text-pretty font-semibold tracking-[-0.003em] [overflow-wrap:anywhere]",
						step.text.length > LONG ? LONG_WORDS : WORDS,
						FADING_INK,
					)}
				>
					{step.text}
				</p>
				<StepChips chips={chips} />
				{step.stillFor ? (
					<p className={cn("text-subtitle", QUIET)}>
						Other numbers in this step are still for {step.stillFor}.
					</p>
				) : null}
				{step.equipment?.length ? (
					<p className={cn("flex items-start gap-sm text-subtitle", QUIET)}>
						<span className="flex h-[1lh] shrink-0 items-center">
							<Icon name="equipment" />
						</span>
						<span>{step.equipment.join(" · ")}</span>
					</p>
				) : null}
				{step.tip ? (
					<TipNote className="bg-transparent text-inherit group-data-current/step:bg-tip-surface [&>:first-child]:opacity-45 contrast-more:[&>:first-child]:opacity-80 group-data-current/step:[&>:first-child]:opacity-100">
						<p>{step.tip}</p>
					</TipNote>
				) : null}
			</div>
			{current ? null : (
				<button
					type="button"
					tabIndex={-1}
					aria-label={`Step ${n}. ${step.text}`}
					onClick={() => onSelect(index)}
					className="hover-wash absolute inset-0 cursor-pointer rounded-[inherit]"
				/>
			)}
		</li>
	)
})

function StepPhoto({ src }: { src: string }) {
	const [failed, setFailed] = useState(false)
	return (
		<ImageFrame className={cn("h-[150px] w-full rounded-row transition-opacity", PICTURE, FADE)}>
			{failed ? null : (
				<FadeImage src={src} alt="" loading="lazy" onError={() => setFailed(true)} />
			)}
		</ImageFrame>
	)
}

/**
 * Ingredient chips: the food itself, the name and the amount, in a pill (decision
 * 2026-12-26-one-recipe-page). Every chip keeps its face however many the step has. On a phone a few
 * stand one under another, big enough to read from the stove; more of them wrap, and a long name gives
 * way before its amount does.
 */
const A_FEW = 4
function StepChips({ chips }: { chips: Chip[] }) {
	if (!chips.length) return null
	const few = chips.length <= A_FEW
	return (
		<ul
			aria-label="Ingredients for this step"
			className={cn("flex flex-wrap gap-sm", few && "max-desktop:flex-col max-desktop:items-start")}
		>
			{chips.map((chip) => (
				<li
					key={chip.key}
					className={cn(
						"inline-flex h-9 max-w-full items-center gap-xs whitespace-nowrap rounded-capsule bg-card/45 pr-md text-subtitle shadow-hairline group-data-current/step:shadow-none",
						"group-data-current/step:bg-card",
						few && "max-desktop:h-11 max-desktop:gap-sm max-desktop:pr-lg max-desktop:text-body",
						chip.ingredient ? "pl-1.5" : "pl-md",
					)}
				>
					{chip.ingredient ? (
						<IngredientThumb
							bare
							size={few ? 34 : 28}
							desktopSize={28}
							category={chip.ingredient.category}
							imageUrl={chip.ingredient.imageUrl}
							className={PICTURE}
						/>
					) : null}
					<span className="truncate">{chip.name}</span>
					{chip.amount ? <span className={cn("tabular", QUIET)}>{chip.amount}</span> : null}
				</li>
			))}
		</ul>
	)
}
