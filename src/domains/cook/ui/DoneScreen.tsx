// The Done route's screen: the recipe's title and count, the last note, then Done. The count is the
// one Cook's finish press took; on a deep link it is worked out from the dish (already cooked
// means the count already holds this cook). While it loads, a skeleton of Done's own shape.
import { SkeletonBlock, SkeletonGate } from "@/design-system/components/Skeleton"
import { useCookRecipe, useLastNote, useMealQueue } from "../data"
import { type MealAddress, type MealQueue, nextCookCount } from "../rules"
import { CookFailed, CookNotFound, StateFrame } from "./CookStates"
import { DoneView } from "./DoneView"
import { sittingFor } from "./sitting"

export interface DoneScreenProps {
	recipeId: string
	meal?: MealAddress
	onLeave: () => void
}

function countFor(
	recipeId: string,
	meal: MealAddress | undefined,
	timesMade: number | undefined,
	queue: MealQueue | undefined,
) {
	const noted = sittingFor(recipeId, meal).count
	if (noted !== undefined) return noted
	const counted = queue?.evening[queue.current]?.cooked
	return counted ? Math.max(1, Math.floor(timesMade ?? 0)) : nextCookCount(timesMade)
}

/** Done's shape while the recipe loads: the picture, the two lines, then how it went. */
function DoneSkeleton() {
	return (
		<div className="fixed inset-0 bg-background px-xxl pt-[calc(env(safe-area-inset-top)+64px)] desktop:pt-16">
			<div className="mx-auto flex max-w-[440px] flex-col items-center">
				<SkeletonBlock className="aspect-[4/3] w-64 rounded-card" />
				<SkeletonBlock className="mt-xl h-8 w-44" />
				<SkeletonBlock className="mt-sm h-4 w-60" />
				<div className="mt-xxl flex w-full flex-col gap-lg">
					<div className="flex flex-col gap-md">
						<SkeletonBlock className="h-5 w-28" />
						<div className="flex gap-md">
							<SkeletonBlock className="h-12 flex-1 rounded-card" />
							<SkeletonBlock className="h-12 flex-1 rounded-card" />
						</div>
					</div>
					<SkeletonBlock className="h-[50px] w-full rounded-card" />
					<SkeletonBlock className="h-[54px] w-full rounded-card" />
				</div>
			</div>
		</div>
	)
}

export default function DoneScreen({ recipeId, meal, onLeave }: DoneScreenProps) {
	const recipe = useCookRecipe(recipeId)
	const resolvedId = recipe.status === "ready" ? recipe.data?._id : undefined
	const queue = useMealQueue(resolvedId, meal)
	const note = useLastNote(resolvedId)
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
	const loading =
		recipe.status === "loading" || queue.status === "loading" || note.status === "loading"
	return (
		<SkeletonGate loading={loading} skeleton={<DoneSkeleton />}>
			{recipe.status !== "ready" || !recipe.data ? null : (
				<DoneView
					recipeId={recipe.data._id}
					title={recipe.data.title}
					count={countFor(
						recipe.data._id,
						meal,
						recipe.data.timesMade,
						queue.status === "ready" ? queue.data : undefined,
					)}
					meal={meal}
					lastNote={note.status === "ready" ? note.data : undefined}
					onLeave={onLeave}
				/>
			)}
		</SkeletonGate>
	)
}
