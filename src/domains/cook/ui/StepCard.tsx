// One step on the Cook wheel (native CookStepsList.cardBody). Every card is one element for as long
// as Cook is open, drawn at full content, so nothing is rebuilt and no card changes height when it
// becomes current: being current is paint only, a 200 ms crossfade (150 ms with reduced motion) of its
// words, straight on the page. The steps around it wear the placeholder ink, which reads
// as "not yet" and still passes 4.5:1 (native dims them to 45%). A tap on one goes there.
import { memo, type ReactNode, useMemo, useState } from "react"
import { cn } from "@/design-system/cn"
import { FadeImage, ImageFrame } from "@/design-system/components/FadeImage"
import { TipNote } from "@/design-system/components/TipNote"
import { Icon } from "@/design-system/icons/Icon"
import { placeInWords, placeName, type StepPlace } from "../parts"
import { IngredientRow, IngredientTile } from "./IngredientRow"
import type { Chip, ReadStep } from "./ingredients"

export interface StepCardProps {
	step: ReadStep
	index: number
	/** Where it is in the recipe ("Crust, step 2"). */
	place: StepPlace
	current: boolean
	chips: Chip[]
	/** The part that starts with this step, over its words. */
	part?: string
	/** Its question is open: the words wear a plate, so it is plain what is asked about. */
	asked: boolean
	/** What must be seen before cooking: it stands over the first step's words. */
	warning?: ReactNode
	onSelect: (index: number) => void
	/** The step's words were tapped: a question about it. Absent where Buna can't be asked. */
	onAsk?: (index: number) => void
	onIngredient: (step: number, ingredient: number, use: string) => void
	/** The wheel measures its cards. Stable, so a card is drawn again only when it changes. */
	cardRef: (index: number, el: HTMLElement | null) => void
}

const FADE = "duration-(--dur-color) ease-out motion-reduce:duration-(--dur-press)"
const DIM = "text-placeholder contrast-more:text-label-secondary"
// The step's words and its photo carry the fade. The small things in the rows change with them but at
// once: a dozen more fades cost frames in the middle of the glide.
const INK = cn(DIM, "group-data-current/step:text-label-primary")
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
	const { step, index, place, current, chips, part, asked, warning, onSelect, onAsk, cardRef } =
		props
	const ref = useMemo(() => (el: HTMLElement | null) => cardRef(index, el), [cardRef, index])
	return (
		<li
			ref={ref}
			data-step={index}
			data-current={current ? "" : undefined}
			aria-current={current ? "step" : undefined}
			aria-label={
				current ? `Current ${place.part ? "step, " : ""}${placeInWords(place)}` : undefined
			}
			className="group/step relative rounded-panel p-sm outline-offset-2 desktop:p-md group-focus-visible/wheel:data-current:outline-2 group-focus-visible/wheel:data-current:outline-focus-ring"
		>
			{/* A step to come is one button with its words as the name; the current one is read in full. */}
			<div inert={!current} className={cn("flex flex-col gap-md", INK)}>
				{warning ? <div className="empty:hidden">{warning}</div> : null}
				{part ? <p className={cn("text-section font-bold", QUIET)}>{part}</p> : null}
				{step.imageUrl ? <StepPhoto src={step.imageUrl} /> : null}
				<StepWords
					text={step.text}
					asked={asked}
					onAsk={current && onAsk ? () => onAsk(index) : undefined}
				/>
				<StepIngredients chips={chips} onOpen={(ing, use) => props.onIngredient(index, ing, use)} />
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
					aria-label={`${placeName(place)}. ${step.text}`}
					onClick={() => onSelect(index)}
					className="hover-wash absolute inset-0 cursor-pointer rounded-[inherit]"
				/>
			)}
		</li>
	)
})

/** A number never parts from its measure at the end of a line: "175 °C", "23 cm". */
const whole = (text: string) =>
	text.replace(/(\d) (?=°|(?:g|kg|ml|cl|l|cm|mm|oz|lb|tsp|tbsp|min)\b)/g, "$1\u00a0")

/**
 * The instruction. A tap on it asks about it, as the Ask button does for the keys and readers; a tap that
 * ends a selection, or one that stops the scroll, is not one.
 */
function StepWords({
	text,
	asked,
	onAsk,
}: {
	text: string
	asked: boolean
	onAsk: (() => void) | undefined
}) {
	return (
		// biome-ignore lint/a11y/useKeyWithClickEvents: the Ask button, and A, are the way in for keys and readers
		<p
			onClick={onAsk && (() => (getSelection()?.isCollapsed ?? true) && onAsk())}
			className={cn(
				"-mx-md rounded-card px-md py-sm text-pretty font-semibold tracking-[-0.003em] [overflow-wrap:anywhere]",
				"transition-[color,background-color]",
				text.length > LONG ? LONG_WORDS : WORDS,
				FADE,
				INK,
				onAsk && "cursor-pointer active:bg-muted pointer-fine:hover:bg-muted/60",
				asked && "bg-muted",
			)}
		>
			{whole(text)}
		</p>
	)
}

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

/** More than this many stand two beside each other. */
const A_FEW = 4

/** What the step takes, one under another: the food, its name and how much (decision 2027-01-02-cook-asks-here). */
function StepIngredients({
	chips,
	onOpen,
}: {
	chips: Chip[]
	onOpen: (index: number, use: string) => void
}) {
	if (!chips.length) return null
	const look = { quiet: QUIET, picture: PICTURE, onOpen }
	const isMany = chips.length > A_FEW
	return (
		<ul
			aria-label="Ingredients for this step"
			className={isMany ? "grid grid-cols-2 gap-x-lg gap-y-xs" : "flex flex-col"}
		>
			{chips.map((chip) =>
				isMany ? (
					<li key={chip.key}>
						<IngredientTile
							{...look}
							chip={chip}
							isNamesake={chips.some(({ key, name }) => key !== chip.key && name === chip.name)}
							className="-mx-sm w-[calc(100%+var(--spacing-sm)*2)] rounded-row px-sm"
						/>
					</li>
				) : (
					<li key={chip.key} className="border-divider [&+&]:border-t-(length:--hairline)">
						<IngredientRow
							{...look}
							chip={chip}
							size="step"
							className="-mx-md w-[calc(100%+var(--spacing-md)*2)] rounded-row px-md"
						/>
					</li>
				),
			)}
		</ul>
	)
}
