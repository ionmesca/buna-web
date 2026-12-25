// "Already in your pantry" (native PantryExclusionSection.swift, BUN-416): the staples the planned
// meals leaned on, so the list left them off. A plain card (card fill, hairline, no shadow). Tapping
// a chip says "I'm out": it leaves at once, the line joins the list, and the toast offers Undo. No
// sparkle and no provenance badge (owner rejected both). Dismissal holds until the set changes.
import { useState } from "react"
import { useRunAction } from "@/actions"
import { cn } from "@/design-system/cn"
import { IconButton } from "@/design-system/components/IconButton"
import { ListMotion, listItem } from "@/design-system/components/ListMotion"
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
	className,
}: {
	items: Exclusion[]
	onDismiss(): void
	headingId: string
	className?: string
}) {
	const { run } = useRunAction("pantry_out")
	return (
		<section
			aria-labelledby={headingId}
			className={cn("card-surface flex flex-col gap-md p-lg", className)}
		>
			<div className="flex items-start gap-sm">
				<div className="flex min-w-0 flex-1 flex-col gap-xs">
					<h2
						id={headingId}
						className="flex items-center gap-sm text-subtitle-strong text-label-primary"
					>
						<Icon name="pantry" className="shrink-0 text-label-secondary" />
						Already in your pantry
					</h2>
					<p className="pl-[calc(1.3em+var(--spacing-sm))] text-footnote text-label-secondary">
						{/* Nobody taps on a desktop: the prototype's panel says "Pick". */}
						<span className="desktop:hidden">Tap one</span>
						<span className="hidden desktop:inline">Pick one</span> if you're running low
					</p>
				</div>
				<IconButton
					icon="close"
					glyph="xs"
					aria-label="Dismiss pantry notice"
					onClick={onDismiss}
					className="-mt-md -mr-md text-label-secondary"
				/>
			</div>
			<ListMotion order={items.map((item) => item.id)} layout="grid">
				<ul className="flex flex-wrap gap-sm">
					{items.map((item) => (
						<li key={item.id} {...listItem(item.id)}>
							<button
								type="button"
								title="Moves it to your shopping list and out of your pantry"
								onClick={() => void run({ pantryItemId: item.pantryItemId, name: item.name })}
								className={cn(
									"press-scale hover-wash flex min-h-(--touch-target) items-center gap-sm rounded-row bg-background px-md text-body text-label-primary shadow-hairline desktop:min-h-9",
								)}
							>
								<Icon name="addToShopping" className="shrink-0 text-label-secondary" />
								{item.name}
							</button>
						</li>
					))}
				</ul>
			</ListMotion>
		</section>
	)
}
