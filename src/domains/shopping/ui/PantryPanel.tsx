// "Already in your pantry" (native PantryExclusionSection.swift, BUN-416): the staples the planned
// meals leaned on, so the list left them off. A plain card (card fill, hairline, no shadow) led by the
// Pantry's own picture, the canisters. Each staple shows its photo, as on the list. In the desktop
// rail they stand one per row; under the list on a phone they wrap as chips. Tapping one says "I'm
// out": it leaves at once, the line joins the list, and the toast offers Undo. No sparkle and no
// provenance badge (owner rejected both). Dismissal holds until the set changes.
import { useState } from "react"
import { useRunAction } from "@/actions"
import { cn } from "@/design-system/cn"
import { IconButton } from "@/design-system/components/IconButton"
import { IngredientThumb } from "@/design-system/components/IngredientThumb"
import { ListMotion, listCard, listItem } from "@/design-system/components/ListMotion"
import { ScrollBar } from "@/design-system/components/ScrollBar"
import { StillLife } from "@/design-system/components/StillLife"
import { Icon } from "@/design-system/icons/Icon"
import type { Exclusion } from "../data"
import { exclusionDigest } from "../pantry/rules"

const DISMISSED_KEY = "buna.pantryNotice.dismissed"

function readDismissed(): string | null {
	try {
		return window.localStorage.getItem(DISMISSED_KEY)
	} catch {
		return null
	}
}

function writeDismissed(digest: string) {
	try {
		window.localStorage.setItem(DISMISSED_KEY, digest)
	} catch {
		// Storage can be off (private window); the notice simply stays away for this visit.
	}
}

/** Whether the notice for this set of staples was put away, and the door that puts it away. */
export function usePantryNotice(items: Exclusion[]) {
	const digest = exclusionDigest(items.map((item) => item.pantryItemId))
	const [dismissed, setDismissed] = useState(readDismissed)
	return {
		visible: items.length > 0 && dismissed !== digest,
		dismiss() {
			writeDismissed(digest)
			setDismissed(digest)
		},
	}
}

export function PantryPanel({
	items,
	onDismiss,
	headingId,
	layout,
	picture = true,
}: {
	items: Exclusion[]
	onDismiss(): void
	headingId: string
	/** rail: the desktop's side column, one staple per row. inline: under the list, chips that wrap. */
	layout: "rail" | "inline"
	/** The canisters. Off under an empty list, whose own picture already stands above. */
	picture?: boolean
}) {
	const { run } = useRunAction("pantry_out")
	const markOut = (item: Exclusion) =>
		void run({ pantryItemId: item.pantryItemId, name: item.name })
	return (
		<section
			aria-labelledby={headingId}
			className="card-surface relative flex min-h-0 flex-col"
			{...listCard}
		>
			<Heading id={headingId} layout={layout} picture={picture} onDismiss={onDismiss} />
			<ListMotion
				order={items.map((item) => item.id)}
				layout={layout === "rail" ? "column" : "grid"}
				className={cn(layout === "rail" && "min-h-0 grow overflow-y-auto overscroll-contain")}
			>
				{layout === "rail" ? (
					<ul className="flex flex-col px-sm pb-sm">
						{items.map((item) => (
							<li key={item.id} {...listItem(item.id)}>
								<Staple
									item={item}
									onClick={() => markOut(item)}
									className="press-row min-h-(--touch-target) w-full gap-md px-sm py-xs text-body outline-offset-[-2px] desktop:min-h-11"
									thumb={32}
								/>
							</li>
						))}
					</ul>
				) : (
					<ul className="flex flex-wrap gap-sm px-lg pb-lg">
						{items.map((item) => (
							<li key={item.id} {...listItem(item.id)} className="max-w-full">
								<Staple
									item={item}
									onClick={() => markOut(item)}
									className="press-scale hover-wash relative h-9 max-w-full gap-sm bg-background pr-md pl-xs text-subtitle shadow-hairline after:absolute after:inset-x-0 after:-inset-y-1"
									thumb={24}
								/>
							</li>
						))}
					</ul>
				)}
			</ListMotion>
			{layout === "rail" ? <ScrollBar along="column" /> : null}
		</section>
	)
}

/** One staple: its photo, its name and the cart that says the tap adds it to the list. */
function Staple({
	item,
	onClick,
	thumb,
	className,
}: {
	item: Exclusion
	onClick(): void
	/** The photo's side in CSS pixels: 24 in a chip (native's chip), 32 in a row. */
	thumb: number
	className: string
}) {
	return (
		<button
			type="button"
			title="Moves it from pantry to shopping list"
			onClick={onClick}
			className={cn("flex items-center rounded-row text-label-primary", className)}
		>
			<IngredientThumb size={thumb} category={item.category} imageUrl={item.imageUrl} />
			<span className="min-w-0 flex-1 truncate text-left">{item.name}</span>
			<Icon name="addToShopping" className="shrink-0 text-label-secondary" />
		</button>
	)
}

/** The canisters (unless `picture` is off), the title with its hint, and the ✕. */
function Heading({
	id,
	layout,
	picture,
	onDismiss,
}: {
	id: string
	layout: "rail" | "inline"
	picture: boolean
	onDismiss(): void
}) {
	return (
		<div
			className={cn(
				"relative flex gap-md",
				layout === "rail" ? "flex-col pt-lg pr-12 pb-sm pl-lg" : "items-center py-md pr-12 pl-lg",
			)}
		>
			{picture ? (
				// Pulled back by the stage's own margin, so the jars start on the title's edge (native).
				<StillLife
					name="canisters"
					className={cn("shrink-0", layout === "rail" ? "-ml-5 w-28" : "-ml-md w-18")}
				/>
			) : null}
			<div className="flex min-w-0 flex-1 flex-col gap-xs">
				<h2 id={id} className="text-subtitle-strong text-label-primary">
					Already in your pantry
				</h2>
				<p className="text-footnote text-label-secondary">Pick one if you're running low</p>
			</div>
			<IconButton
				icon="close"
				glyph="xs"
				aria-label="Dismiss pantry notice"
				onClick={onDismiss}
				className="absolute top-xs right-xs text-label-secondary"
			/>
		</div>
	)
}
