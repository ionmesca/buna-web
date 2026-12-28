// One grocery line (native ShoppingRows.swift GroceryRow). Checking strikes and dims a line in place and never moves it (only Clear does).
// In a shop one thumb ticks: on a phone the whole row does, and the picture opens the thing. With a mouse
// the row opens it beside the list and the check ticks. The amount sits in its own trailing column, the
// check in the 44 px slot the section ring above shares. Remove is a swipe on the phone, the ⋯ that shows beside the
// check on the desktop, and the row's long-press / right-click menu everywhere.
import type { ReactNode } from "react"
import { cn } from "@/design-system/cn"
import { AdaptiveMenu, type MenuRow } from "@/design-system/components/AdaptiveMenu"
import { ChangeHighlight } from "@/design-system/components/ChangeHighlight"
import { IconButton } from "@/design-system/components/IconButton"
import { IngredientThumb } from "@/design-system/components/IngredientThumb"
import { ProgressRing } from "@/design-system/components/ProgressRing"
import { SwipeRow } from "@/design-system/components/SwipeRow"
import { READING } from "@/design-system/layout"
import { useJustChanged } from "@/lib/just-changed"
import type { Row } from "../rules"
import { pressedIn } from "./bag-flight"

/** The grocery's square: 58 px on the phone, 32 on the desktop's one-line rows. */
export const FACE = { size: 58, desktopSize: 32 } as const
/** A row's height: the picture with 9 px of air above and under it, and the desktop's one line. */
export const LINE = "min-h-19 desktop:min-h-(--list-row-height) desktop:py-0"

// The row's trailing inset hands the ring's 44 px slot the page gutter: the 28 px circle lands on
// the same line as the section ring above it.
export const ROW_END = "pr-[calc(var(--spacing-xl)-(var(--touch-target)-28px)/2)]"
export const ROW_GUTTER = cn("pl-xl", ROW_END)
/** The desktop's edges, the Plan's: words start 16 in, a row's wash stands 8 off the column's
 *  edges, and the last 44 px lane (the check, or the Pantry's ⋯) ends where the wash does. */
export const ROW_WASH = "desktop:mx-sm desktop:rounded-row"
export const IN_WASH = "desktop:pr-0 desktop:pl-sm"
export const IN_COLUMN = cn("desktop:pr-sm desktop:pl-lg", READING)

/** Before the check (in the Pantry the cart), the desktop keeps the ⋯ its own lane, on the rows and on the
 *  band above them. */
export const MENU_LANE = "desktop:mr-[calc(var(--icon-button)+var(--spacing-xs))]"

/** What a band says, in the rows' lanes. */
export const IN_BAND = cn("desktop:h-full desktop:items-center desktop:py-0", IN_COLUMN)

export interface GroceryRowProps {
	row: Row
	amount?: string
	/** Its picture is fetched at once (IngredientThumb). */
	soon?: boolean
	/** The desktop's row: it opens the thing, only the check ticks. */
	desktop: boolean
	/** It is open beside the list. */
	open?: boolean
	/** Another dish's things are being looked for. */
	aside?: boolean
	onOpen(): void
	onToggle(): void
	onRemove(): unknown
}

/** A line's one verb, behind its ⋯ and under a right-click (GroceryList). */
export const lineMenu = (onRemove: () => unknown): MenuRow[] => [
	{ label: "Remove", icon: "delete", destructive: true, onSelect: onRemove },
]

/** The row's two buttons share its height; each keeps to its own part of it. */
export const PART = cn("flex cursor-pointer items-center rounded-[inherit] py-sm text-left", LINE)

export function GroceryRow(props: GroceryRowProps) {
	const { row, amount, soon, desktop, open = false, aside = false } = props
	const { onOpen, onToggle, onRemove } = props
	const { line } = row
	const { checked } = line
	const said = amount ? `${line.name}, ${amount}` : line.name
	const words = <Words {...{ line, amount, aside }} />
	return (
		<SwipeRow action={{ label: "Remove", icon: "delete", onAction: onRemove }}>
			{/* Buna just changed this line: it lights for a moment. */}
			<ChangeHighlight changedAt={useJustChanged(line.id)} className={READING}>
				<div
					data-menu-for={line.id}
					className={cn(
						"press-row relative flex items-center data-menu-open:bg-muted has-data-open:bg-muted",
						ROW_WASH,
						open && "bg-muted",
					)}
				>
					<Opener {...{ line, soon, aside, open, onOpen }} name={desktop ? said : line.name}>
						{desktop ? words : null}
					</Opener>
					<button
						type="button"
						aria-pressed={checked}
						aria-label={said}
						onClick={(event) => {
							pressedIn(event.currentTarget)
							onToggle()
						}}
						data-row-body={desktop ? undefined : ""}
						data-checked={checked || undefined}
						data-line={line.id}
						className={cn(
							PART,
							"min-w-0 flex-1 outline-offset-[-2px] desktop:flex-none",
							ROW_END,
							"desktop:pr-0",
						)}
					>
						{desktop ? null : words}
						<span
							className={cn(
								"grid transition-opacity duration-(--dur-color) ease-out",
								aside && "opacity-40",
							)}
						>
							<ProgressRing done={checked ? 1 : 0} total={1} />
						</span>
					</button>
					<AdaptiveMenu
						label={line.name}
						align="end"
						sections={[{ rows: lineMenu(onRemove) }]}
						trigger={
							<IconButton
								icon="more"
								size="desktop"
								aria-label={`More for ${line.name}`}
								className="row-more absolute top-1/2 right-(--touch-target) hidden -translate-y-1/2 text-label-secondary desktop:grid"
							/>
						}
					/>
				</div>
			</ChangeHighlight>
		</SwipeRow>
	)
}

/** Its picture, and with a mouse all of the row up to the check: it opens the thing. */
function Opener({
	line,
	name,
	soon,
	aside,
	open,
	onOpen,
	children,
}: Pick<GroceryRowProps, "soon" | "aside" | "open" | "onOpen"> & {
	line: Row["line"]
	name: string
	children: ReactNode
}) {
	return (
		<button
			type="button"
			aria-label={`About ${name}`}
			aria-expanded={open}
			data-opens={line.id}
			onClick={onOpen}
			className={cn(
				PART,
				"shrink-0 gap-row-gap pr-lg pl-xl max-[340px]:pr-sm outline-offset-[-4px] desktop:min-w-0 desktop:flex-1 desktop:pr-0 desktop:pl-sm desktop:outline-offset-[-2px]",
			)}
		>
			<span
				data-food={line.id}
				className={cn(
					"shrink-0 transition-opacity duration-(--dur-color) ease-out",
					aside && "opacity-30",
				)}
			>
				<IngredientThumb
					{...FACE}
					category={line.aisle}
					imageUrl={line.imageUrl}
					dimmed={line.checked}
					soon={soon}
				/>
			</span>
			{children}
		</button>
	)
}

/** The name and the amount. With large letters on a phone the amount goes under a name that would lose its
 *  end to it. */
function Words({ line, amount, aside }: { line: Row["line"]; amount?: string; aside: boolean }) {
	const { checked } = line
	return (
		// Checked recedes through the chip's dim, the secondary ink and the strike, never a
		// layer opacity: dimmed secondary text would fall under 4.5:1.
		<span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-md pr-xs desktop:flex-nowrap">
			<span
				className={cn(
					"relative min-w-0 truncate text-row-title transition-[color] duration-(--dur-cross-off) ease-out",
					checked || aside ? "text-label-secondary" : "text-label-primary",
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
			<span className={cn("shrink-0 text-subtitle text-label-secondary tabular", MENU_LANE)}>
				{amount}
			</span>
		</span>
	)
}
