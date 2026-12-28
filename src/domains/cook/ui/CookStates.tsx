// Cook and Done before, or instead of, a recipe: a Cook-shaped skeleton after the 150 ms grace
// (never a count or an empty claim while loading), the failure with Retry, the recipe that is not
// there, and a recipe with no steps yet. Each keeps a way out.
import type { ReactNode } from "react"
import { cn } from "@/design-system/cn"
import { EmptyState } from "@/design-system/components/EmptyState"
import { IconButton } from "@/design-system/components/IconButton"
import { EmptyPan } from "@/design-system/components/OnTheB"
import { SkeletonBlock, SkeletonText } from "@/design-system/components/Skeleton"
import { Button } from "@/design-system/primitives/button"
import { CallCorner } from "./CallFace"

/** A phone's whole screen; on a desktop the page's card, whose corners it keeps. */
export const COOK_PLACE =
	"fixed inset-0 bg-background text-label-primary desktop:absolute desktop:rounded-[inherit]"

/** The row a way out stands in, under a phone's own status bar. */
export const COOK_TOP =
	"flex min-h-15 shrink-0 items-center px-sm pt-[max(var(--spacing-xs),env(safe-area-inset-top))] desktop:min-h-(--header-height) desktop:px-md desktop:pt-0"

export function StateFrame({ onClose, children }: { onClose: () => void; children: ReactNode }) {
	return (
		<div className={cn(COOK_PLACE, "overflow-y-auto")}>
			<div className={cn(COOK_TOP, "justify-end")}>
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
			className={cn(
				COOK_PLACE,
				"pt-[max(var(--spacing-xs),env(safe-area-inset-top))] desktop:pt-0",
			)}
		>
			<div className="flex h-15 items-center px-lg desktop:h-(--header-height)">
				<SkeletonBlock className="ml-11 h-4 w-32 desktop:ml-9" />
			</div>
			<SkeletonBlock className="mx-lg h-1 rounded-full" />
			<div className="mx-auto max-w-[704px] px-md pt-[7dvh] desktop:px-xxl">
				<div className="flex flex-col gap-md rounded-card bg-surface p-lg">
					<SkeletonBlock className="h-4 w-11" />
					<SkeletonText lines={3} className="[&>*]:h-6" />
					<div className="flex gap-sm">
						<SkeletonBlock className="h-8 w-28 rounded-row" />
						<SkeletonBlock className="h-8 w-24 rounded-row" />
					</div>
				</div>
				<div className="mt-lg flex flex-col gap-md p-lg opacity-45">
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
			picture={<EmptyPan />}
			title="No steps for this recipe yet"
			action={
				<Button variant="ordinary" onClick={onClose}>
					Close
				</Button>
			}
		/>
	)
}
