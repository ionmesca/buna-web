// Cook and Done before, or instead of, a recipe: a Cook-shaped skeleton after the 150 ms grace
// (never a count or an empty claim while loading), the failure with Retry, the recipe that is not
// there, and a recipe with no steps yet. Each keeps a way out.
import type { ReactNode } from "react"
import { EmptyState } from "@/design-system/components/EmptyState"
import { IconButton } from "@/design-system/components/IconButton"
import { SkeletonBlock, SkeletonText } from "@/design-system/components/Skeleton"
import { Button } from "@/design-system/primitives/button"
import { CallCorner } from "./CallFace"

export function StateFrame({ onClose, children }: { onClose: () => void; children: ReactNode }) {
	return (
		<div className="fixed inset-0 overflow-y-auto bg-background text-label-primary">
			<div className="pt-[max(var(--spacing-sm),env(safe-area-inset-top))] pr-md pl-[calc(var(--spacing-md)+env(safe-area-inset-left))]">
				<IconButton icon="close" aria-label="Close cooking" onClick={onClose} />
			</div>
			{children}
			<CallCorner />
		</div>
	)
}

/** Cook's shape on the way in: the chrome, then the first two cards where they will rest. */
export function CookSkeleton() {
	return (
		<div
			aria-hidden
			className="fixed inset-0 bg-background px-xl pt-[max(var(--spacing-sm),env(safe-area-inset-top))]"
		>
			<div className="mx-auto flex max-w-[720px] flex-col">
				<div className="flex h-11 items-center justify-center">
					<SkeletonBlock className="h-4 w-24" />
				</div>
				<SkeletonBlock className="mt-sm h-1 w-full rounded-full" />
				<div className="mt-[7dvh] flex flex-col gap-md rounded-card bg-surface p-lg">
					<SkeletonBlock className="h-4 w-11" />
					<SkeletonText lines={3} className="[&>*]:h-6" />
					<div className="flex gap-sm">
						<SkeletonBlock className="h-8 w-28 rounded-row" />
						<SkeletonBlock className="h-8 w-24 rounded-row" />
					</div>
				</div>
				<div className="mt-xl flex flex-col gap-md p-lg opacity-45">
					<SkeletonBlock className="h-4 w-11" />
					<SkeletonText lines={2} className="[&>*]:h-6" />
				</div>
			</div>
		</div>
	)
}

export function CookFailed({ onRetry }: { onRetry: () => void }) {
	return (
		<EmptyState
			art="toast"
			title="Couldn't load this recipe"
			message="Check your connection and try again."
			action={
				<Button variant="ordinary" onClick={onRetry}>
					Retry
				</Button>
			}
		/>
	)
}

export function CookNotFound({ onClose }: { onClose: () => void }) {
	return (
		<EmptyState
			art="gingerbread"
			title="This recipe isn't here"
			message="It may have been archived or deleted."
			action={
				<Button variant="ordinary" onClick={onClose}>
					Go back
				</Button>
			}
		/>
	)
}

export function NoSteps({ onClose }: { onClose: () => void }) {
	return (
		<EmptyState
			art="peaPod"
			title="No steps for this recipe yet"
			action={
				<Button variant="ordinary" onClick={onClose}>
					Close
				</Button>
			}
		/>
	)
}
