// The list's three non-list states (native ShoppingView loadingState / failedState / empties):
// a skeleton of the rows that are coming (after the 150 ms grace, never a count or an empty claim
// while loading), a failure with Retry in the native words, and the two taught empties.
import { EmptyState } from "@/design-system/components/EmptyState"
import { SkeletonBlock, useSkeletonGrace } from "@/design-system/components/Skeleton"
import { Button } from "@/design-system/primitives/button"
import { ROW_GUTTER } from "./GroceryRow"

function SkeletonLine() {
	return (
		<span
			className={`flex min-h-15 items-center gap-row-gap py-sm desktop:min-h-(--list-row-height) desktop:py-0 ${ROW_GUTTER}`}
		>
			<SkeletonBlock className="size-10 shrink-0 rounded-chip desktop:size-8" />
			<SkeletonBlock className="h-md w-2/5" />
			<span className="ml-auto grid size-(--touch-target) place-items-center">
				<SkeletonBlock className="size-7 rounded-full" />
			</span>
		</span>
	)
}

/** Rows-shaped placeholder; `label` is what a screen reader hears ("Loading your list…"). */
export function ListLoading({ label, rows = 6 }: { label: string; rows?: number }) {
	const show = useSkeletonGrace(true)
	return (
		<div role="status" aria-label={label} className="flex flex-col pt-sm">
			{show
				? Array.from({ length: rows }, (_, i) => (
						// biome-ignore lint/suspicious/noArrayIndexKey: placeholder rows have no identity
						<SkeletonLine key={i} />
					))
				: null}
		</div>
	)
}

export function LoadFailure({
	title,
	message,
	onRetry,
}: {
	title: string
	message: string
	onRetry(): void
}) {
	return (
		<EmptyState
			art="toast"
			icon="warning"
			title={title}
			message={message}
			action={
				<Button variant="ordinary" onClick={onRetry}>
					Retry
				</Button>
			}
		/>
	)
}

export function GroceriesEmpty({ reveal }: { reveal?: boolean }) {
	return (
		<EmptyState
			art="bag"
			title="Nothing to buy"
			message="The agent fills this from your planned meals."
			reveal={reveal}
		/>
	)
}

export function PantryEmpty() {
	return <EmptyState art="canisters" title="Nothing in the pantry" />
}
