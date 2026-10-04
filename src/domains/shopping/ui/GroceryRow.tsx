// One grocery line and one section marker (native ShoppingRows.swift GroceryRow and
// ShoppingSectionHeader). The whole row toggles; checking strikes and dims it in place and never
// moves it (only Clear does). The amount sits in its own trailing column, the check in the 44 px
// slot the section ring above shares. Remove is the row's long-press / right-click menu.
import { cn } from "@/design-system/cn"
import { ProgressRing } from "@/design-system/components/ProgressRing"
import { Icon, type IconName } from "@/design-system/icons/Icon"
import {
	ContextMenu,
	ContextMenuContent,
	ContextMenuIcon,
	ContextMenuItem,
	ContextMenuTrigger,
} from "@/design-system/primitives/context-menu"
import { AISLES, type Aisle, type Row, type Section } from "../rules"

const ICON = new Map(AISLES.map((aisle) => [aisle.id, aisle.icon as IconName]))

/** The ingredient's photo, or its aisle's glyph on muted (native IngredientThumb). */
export function IngredientChip({
	aisle,
	imageUrl,
	dimmed = false,
}: {
	aisle: Aisle
	imageUrl?: string
	dimmed?: boolean
}) {
	return (
		<span
			aria-hidden="true"
			className={cn(
				"grid size-10 shrink-0 place-items-center overflow-hidden rounded-chip bg-muted text-label-secondary shadow-image-outline desktop:size-8",
				"transition-[filter] duration-(--dur-cross-off) ease-out",
				dimmed && "grayscale-60",
			)}
		>
			{imageUrl ? (
				<img src={imageUrl} alt="" className="size-full object-cover" loading="lazy" />
			) : (
				<Icon name={ICON.get(aisle) ?? "bag"} className="size-4 desktop:size-3.5" />
			)}
		</span>
	)
}

// The row's trailing inset hands the ring's 44 px slot the page gutter: the 28 px circle lands on
// the same line as the section ring above it.
export const ROW_GUTTER = "pl-xl pr-[calc(var(--spacing-xl)-(var(--touch-target)-28px)/2)]"
/** The same trailing inset on the desktop only (the Pantry's ⋯ lane, where the phone has none). */
export const LANE_END = "desktop:pr-[calc(var(--spacing-xl)-(var(--touch-target)-28px)/2)]"

/** A desktop section band (the prototype's .band): 34 px and sticky under the header, on the band
 *  fill, so it reads as a header over the 44 px rows. On the phone a band is native's plain marker. */
export const BAND =
	"desktop:sticky desktop:top-(--header-height) desktop:z-[1] desktop:h-(--band-height) desktop:items-center desktop:bg-bg-band desktop:py-0"

/** The band's hairlines: below always, above from the second band on (the first meets the tabs). */
export const bandRules = (index: number) =>
	index > 0
		? "desktop:shadow-[inset_0_var(--hairline)_0_var(--color-separator),inset_0_calc(var(--hairline)*-1)_0_var(--color-separator)]"
		: "desktop:shadow-[inset_0_calc(var(--hairline)*-1)_0_var(--color-separator)]"

export interface GroceryRowProps {
	row: Row
	amount?: string
	onToggle(): void
	onRemove(): void
}

export function GroceryRow({ row, amount, onToggle, onRemove }: GroceryRowProps) {
	const { line } = row
	const checked = line.checked
	return (
		<ContextMenu>
			<ContextMenuTrigger
				render={
					<button
						type="button"
						aria-pressed={checked}
						aria-label={amount ? `${line.name}, ${amount}` : line.name}
						onClick={onToggle}
					/>
				}
				data-checked={checked || undefined}
				data-line={line.id}
				className={cn(
					"group/row flex min-h-15 w-full cursor-pointer items-center py-sm text-left outline-offset-[-2px] desktop:min-h-(--list-row-height) desktop:py-0",
					"transition-[background-color] duration-(--dur-hover) ease-out hover:bg-fill-hover active:bg-fill-press active:duration-0",
					ROW_GUTTER,
				)}
			>
				{/* Checked recedes through the chip's dim, the secondary ink and the strike, never a
				    layer opacity: dimmed secondary text would fall under 4.5:1. */}
				<span className="flex min-w-0 flex-1 items-center gap-row-gap">
					<IngredientChip aisle={line.aisle} imageUrl={line.imageUrl} dimmed={checked} />
					<span
						className={cn(
							"relative min-w-0 truncate text-row-title transition-[color] duration-(--dur-cross-off) ease-out",
							checked ? "text-label-secondary" : "text-label-primary",
						)}
					>
						{line.name}
						{/* The strike draws left to right on the check; a fade under reduced motion. */}
						<span
							aria-hidden="true"
							className={cn(
								"pointer-events-none absolute inset-x-0 top-[calc(50%+1px)] h-px bg-label-secondary",
								"transition-[clip-path,opacity] duration-(--dur-cross-off) ease-out",
								checked ? "[clip-path:inset(0)]" : "[clip-path:inset(0_100%_0_0)]",
								"motion-reduce:[clip-path:inset(0)]",
								checked ? "motion-reduce:opacity-100" : "motion-reduce:opacity-0",
							)}
						/>
					</span>
					<span className="ml-auto shrink-0 pr-xs pl-md text-subtitle text-label-secondary tabular">
						{amount}
					</span>
				</span>
				<ProgressRing done={checked ? 1 : 0} total={1} />
			</ContextMenuTrigger>
			<ContextMenuContent>
				<ContextMenuItem variant="destructive" onClick={onRemove}>
					Remove
					<ContextMenuIcon>
						<Icon name="delete" />
					</ContextMenuIcon>
				</ContextMenuItem>
			</ContextMenuContent>
		</ContextMenu>
	)
}

/** The section marker: title, the exact count, and the ring that opens the section's actions. */
export function SectionHeader({
	section,
	index,
	headingId,
	onOpenActions,
}: {
	section: Section
	/** Its place in the list: the first band draws no hairline above. */
	index: number
	headingId: string
	onOpenActions(): void
}) {
	return (
		<div className={cn("flex items-center gap-sm pt-md pb-xs", BAND, bandRules(index), ROW_GUTTER)}>
			<h2
				id={headingId}
				className="min-w-0 flex-1 truncate text-subtitle-strong text-label-primary"
			>
				{section.title}
			</h2>
			<span aria-hidden="true" className="text-subtitle text-label-secondary tabular">
				{section.done}/{section.total}
			</span>
			<button
				type="button"
				aria-label={section.label}
				onClick={onOpenActions}
				className="grid shrink-0 cursor-pointer place-items-center rounded-full transition-[scale] duration-(--dur-press) ease-out active:scale-(--press-scale)"
			>
				{/* The 44 px lane keeps its width (the circle stays over the rows' rings); the band
				    is 34 px tall, so the slot is too. */}
				<ProgressRing
					done={section.done}
					total={section.total}
					scale="section"
					className="desktop:h-(--band-height)"
				/>
			</button>
		</div>
	)
}
