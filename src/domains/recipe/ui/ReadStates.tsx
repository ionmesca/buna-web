// The Read page before and instead of a recipe (native RecipeReadView.readBody): a skeleton after
// the grace (never a count or an empty claim while loading), the failure with Retry, and the honest
// "not found" in native words.
import { EmptyState } from "@/design-system/components/EmptyState"
import { SkeletonBlock, SkeletonRow, SkeletonText } from "@/design-system/components/Skeleton"
import { Button } from "@/design-system/primitives/button"
import type { ReadBack } from "./read-page-props"

export function ReadSkeleton({ titled }: { titled: boolean }) {
	return (
		<div aria-hidden className="flex flex-col gap-xxl">
			{titled ? null : (
				<div className="flex flex-col gap-sm">
					<SkeletonBlock className="h-8 w-3/4" />
					<SkeletonText lines={1} className="w-1/2" />
				</div>
			)}
			<div className="flex flex-col gap-md">
				<SkeletonBlock className="h-6 w-28" />
				<SkeletonRow />
				<SkeletonRow />
				<SkeletonRow />
			</div>
			<div className="flex flex-col gap-md">
				<SkeletonBlock className="h-6 w-20" />
				<SkeletonText lines={3} />
			</div>
		</div>
	)
}

export function ReadFailed({ onRetry }: { onRetry(): void }) {
	return (
		<EmptyState
			art="toast"
			icon="warning"
			title="Couldn't load this recipe"
			message="Check your connection and try again."
			action={
				<Button variant="ordinary" onClick={onRetry}>
					Retry
				</Button>
			}
			className="pt-xl"
		/>
	)
}

export function ReadNotFound({ back }: { back?: ReadBack }) {
	return (
		<EmptyState
			art="eggshell"
			title="This recipe isn't here"
			message="It may have been archived or deleted."
			action={
				back ? (
					<Button variant="ordinary" onClick={back.go}>
						{`Back to ${back.label}`}
					</Button>
				) : undefined
			}
			className="pt-xl"
		/>
	)
}
