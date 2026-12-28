// The Done route's screen: the dish's picture and how it was. While the recipe loads, a skeleton of
// Done's own shape.
import { cn } from "@/design-system/cn"
import { SkeletonBlock, SkeletonGate } from "@/design-system/components/Skeleton"
import { useCookRecipe, useLastNote } from "../data"
import type { MealAddress } from "../rules"
import { COOK_PLACE, CookFailed, CookNotFound, StateFrame } from "./CookStates"
import { DoneView } from "./DoneView"

export interface DoneScreenProps {
	recipeId: string
	meal?: MealAddress
	onLeave: () => void
}

function DoneSkeleton() {
	return (
		<div className={cn(COOK_PLACE, "flex flex-col pt-15 desktop:pt-0")}>
			<div className="mx-auto flex w-full max-w-120 flex-1 flex-col items-center px-lg desktop:justify-center">
				<SkeletonBlock className="aspect-9/5 max-h-[45dvh] w-full rounded-card" />
				<SkeletonBlock className="mt-xl h-8 w-60" />
				<SkeletonBlock className="mt-lg h-4 w-24" />
				<div className="mt-md flex w-full max-w-90 gap-sm">
					<SkeletonBlock className="h-13 flex-1 rounded-card" />
					<SkeletonBlock className="h-13 flex-1 rounded-card" />
				</div>
			</div>
		</div>
	)
}

export function DoneScreen({ recipeId, meal, onLeave }: DoneScreenProps) {
	const recipe = useCookRecipe(recipeId)
	const note = useLastNote(recipe.status === "ready" ? recipe.data?._id : undefined)
	if (recipe.status === "error")
		return (
			<StateFrame onClose={onLeave}>
				<CookFailed onRetry={recipe.retry} />
			</StateFrame>
		)
	if (recipe.status === "ready" && !recipe.data)
		return (
			<StateFrame onClose={onLeave}>
				<CookNotFound onClose={onLeave} />
			</StateFrame>
		)
	return (
		<SkeletonGate loading={recipe.status === "loading"} skeleton={<DoneSkeleton />}>
			{recipe.status !== "ready" || !recipe.data ? null : (
				<DoneView
					recipeId={recipe.data._id}
					dish={{ imageUrl: recipe.data.imageUrl, drawn: recipe.data.drawn }}
					meal={meal}
					lastNote={note.status === "ready" ? note.data : undefined}
					onLeave={onLeave}
				/>
			)}
		</SkeletonGate>
	)
}
