// One grocery line and one section marker (native ShoppingRows.swift GroceryRow and
// ShoppingSectionHeader). The whole row toggles; checking strikes and dims it in place and never
// moves it (only Clear does). The amount sits in its own trailing column, the check in the 44 px
// slot the section ring above shares. Remove is a swipe on the phone, the ⋯ that shows beside the
// check on the desktop, and the row's long-press / right-click menu everywhere.
import { cn } from "@/design-system/cn"
import { AdaptiveMenu } from "@/design-system/components/AdaptiveMenu"
import { ChangeHighlight } from "@/design-system/components/ChangeHighlight"
import { IconButton } from "@/design-system/components/IconButton"
import { IngredientThumb } from "@/design-system/components/IngredientThumb"
import { listItem } from "@/design-system/components/ListMotion"
import { ProgressRing } from "@/design-system/components/ProgressRing"
import { RollingCount } from "@/design-system/components/RollingCount"
import { SwipeRow } from "@/design-system/components/SwipeRow"
import { Icon } from "@/design-system/icons/Icon"
import {
	ContextMenu,
	ContextMenuContent,
	ContextMenuIcon,
	ContextMenuItem,
	ContextMenuTrigger,
} from "@/design-system/primitives/context-menu"
import { useJustChanged } from "@/lib/just-changed"
import type { Row, Section } from "../rules"

/** The grocery's square: 40 px on the phone, 32 on the desktop's one-line rows. */
export const FACE = { size: 40, desktopSize: 32 } as const

// The row's trailing inset hands the ring's 44 px slot the page gutter: the 28 px circle lands on
// the same line as the section ring above it.
export const ROW_GUTTER = "pl-xl pr-[calc(var(--spacing-xl)-(var(--touch-target)-28px)/2)]"
/** The same trailing inset on the desktop only (the Pantry's ⋯ lane, where the phone has none). */
export const LANE_END = "desktop:pr-[calc(var(--spacing-xl)-(var(--touch-target)-28px)/2)]"

/** Before the check, the desktop keeps the ⋯ its own lane, on the rows and on the band above them. */
const MENU_LANE = "desktop:mr-[calc(var(--icon-button)+var(--spacing-xs))]"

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
	onRemove(): unknown
}

export function GroceryRow({ row, amount, onToggle, onRemove }: GroceryRowProps) {
	const { line } = row
	const checked = line.checked
	const remove = { label: "Remove", icon: "delete", destructive: true, onSelect: onRemove } as const
	return (
		<SwipeRow action={{ label: "Remove", icon: "delete", onAction: onRemove }}>
			{/* Buna just changed this line: it lights for a moment. */}
			<ChangeHighlight changedAt={useJustChanged(line.id)}>
				<ContextMenu>
					<ContextMenuTrigger className="press-row group/row relative data-popup-open:bg-muted">
						<button
							type="button"
							aria-pressed={checked}
							aria-label={amount ? `${line.name}, ${amount}` : line.name}
							onClick={onToggle}
							data-row-body=""
							data-checked={checked || undefined}
							data-line={line.id}
							className={cn(
								"flex min-h-15 w-full cursor-pointer items-center py-sm text-left outline-offset-[-2px] desktop:min-h-(--list-row-height) desktop:py-0",
								ROW_GUTTER,
							)}
						>
							<Face line={line} amount={amount} />
							<ProgressRing done={checked ? 1 : 0} total={1} />
						</button>
						<AdaptiveMenu
							label={line.name}
							align="end"
							sections={[{ rows: [remove] }]}
							trigger={
								<IconButton
									icon="more"
									size="desktop"
									aria-label={`More for ${line.name}`}
									className={cn(
										"absolute top-1/2 right-[calc(var(--spacing-xl)-(var(--touch-target)-28px)/2+var(--touch-target))] hidden -translate-y-1/2 text-label-secondary desktop:grid",
										"desktop:pointer-fine:opacity-0 desktop:pointer-fine:group-hover/row:opacity-100",
										"desktop:pointer-fine:focus-visible:opacity-100 desktop:pointer-fine:data-popup-open:opacity-100",
									)}
								/>
							}
						/>
					</ContextMenuTrigger>
					<ContextMenuContent>
						<ContextMenuItem variant="destructive" onClick={onRemove}>
							{remove.label}
							<ContextMenuIcon>
								<Icon name={remove.icon} />
							</ContextMenuIcon>
						</ContextMenuItem>
					</ContextMenuContent>
				</ContextMenu>
			</ChangeHighlight>
		</SwipeRow>
	)
}

/** The picture, the name and the amount. */
function Face({ line, amount }: { line: Row["line"]; amount?: string }) {
	const { checked } = line
	return (
		// Checked recedes through the chip's dim, the secondary ink and the strike, never a
		// layer opacity: dimmed secondary text would fall under 4.5:1.
		<span className="flex min-w-0 flex-1 items-center gap-row-gap">
			<IngredientThumb {...FACE} category={line.aisle} imageUrl={line.imageUrl} dimmed={checked} />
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
			<span
				className={cn(
					"ml-auto shrink-0 pr-xs pl-md text-subtitle text-label-secondary tabular",
					MENU_LANE,
				)}
			>
				{amount}
			</span>
		</span>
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
		<div
			{...listItem(`#${section.id}`)}
			className={cn(
				"flex items-center gap-sm pb-sm desktop:gap-xs",
				index === 0 ? "pt-sm" : "pt-md",
				BAND,
				bandRules(index),
				ROW_GUTTER,
			)}
		>
			<h2
				id={headingId}
				className="min-w-0 flex-1 truncate text-subtitle-strong text-label-primary"
			>
				{section.title}
			</h2>
			<span aria-hidden="true" className={cn("text-subtitle text-label-secondary", MENU_LANE)}>
				<RollingCount value={section.done} />/<RollingCount value={section.total} />
			</span>
			<button
				type="button"
				aria-label={section.label}
				onClick={onOpenActions}
				className="press-scale grid shrink-0 place-items-center rounded-full"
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
