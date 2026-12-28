// "Already in your pantry" (native PantryExclusionSection.swift, BUN-416): the staples the planned
// meals leaned on, so the list left them off. A plain card (card fill, hairline, no shadow) led by the
// Pantry's own picture, the canisters. It closes the list: each staple is a chip with its photo, and
// they wrap. Tapping one says "I'm out": it leaves at once, the line joins the list, and the toast offers Undo. No sparkle and no
// provenance badge (owner rejected both). Dismissal holds until the set changes.
import { useState } from "react"
import { useRunAction } from "@/actions"
import { IconButton } from "@/design-system/components/IconButton"
import { IngredientThumb } from "@/design-system/components/IngredientThumb"
import { ListMotion, listCard, listItem } from "@/design-system/components/ListMotion"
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
	picture = true,
}: {
	items: Exclusion[]
	onDismiss(): void
	headingId: string
	/** The canisters. Off under an empty list, whose own picture already stands above. */
	picture?: boolean
}) {
	const { run } = useRunAction("pantry_out")
	const markOut = (item: Exclusion) =>
		void run({ pantryItemId: item.pantryItemId, name: item.name })
	return (
		<section
			aria-labelledby={headingId}
			className="card-surface relative flex flex-col"
			{...listCard}
		>
			<Heading id={headingId} picture={picture} onDismiss={onDismiss} />
			<ListMotion order={items.map((item) => item.id)} layout="grid">
				<ul className="flex flex-wrap gap-sm px-lg pb-lg">
					{items.map((item) => (
						<li key={item.id} {...listItem(item.id)} className="max-w-full">
							<Staple item={item} onClick={() => markOut(item)} />
						</li>
					))}
				</ul>
			</ListMotion>
		</section>
	)
}

/** One staple: its photo, its name and the cart that says the tap adds it to the list. */
function Staple({ item, onClick }: { item: Exclusion; onClick(): void }) {
	return (
		<button
			type="button"
			title="Moves it from pantry to shopping list"
			onClick={onClick}
			className="press-scale hover-wash relative flex h-9 max-w-full items-center gap-sm rounded-row bg-background pr-md pl-xs text-subtitle text-label-primary shadow-hairline after:absolute after:inset-x-0 after:-inset-y-1"
		>
			<IngredientThumb size={24} category={item.category} imageUrl={item.imageUrl} />
			<span className="min-w-0 flex-1 truncate text-left">{item.name}</span>
			<Icon name="addToShopping" className="shrink-0 text-label-secondary" />
		</button>
	)
}

/** The canisters (unless `picture` is off), the title with its hint, and the ✕. */
function Heading({ id, picture, onDismiss }: { id: string; picture: boolean; onDismiss(): void }) {
	return (
		<div className="relative flex items-center gap-md py-md pr-12 pl-lg">
			{picture ? (
				// Pulled back by the stage's own margin, so the jars start on the title's edge (native).
				<StillLife name="canisters" className="-ml-md w-18 shrink-0" />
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
