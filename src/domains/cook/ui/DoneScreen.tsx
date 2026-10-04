// The Done route's screen: the recipe's title and count, the last note, then Done. The count is the
// one Cook's finish press took; on a deep link it is worked out from the dish (already cooked
// means the count already holds this cook).
import { SkeletonGate } from "@/design-system/components/Skeleton"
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

export default function DoneScreen({ recipeId, meal, onLeave }: DoneScreenProps) {
	const recipe = useCookRecipe(recipeId)
	const queue = useMealQueue(recipeId, meal)
	const note = useLastNote(recipeId)
	if (recipe.status === "error")
		return (
			<StateFrame onClose={onLeave}>
				<CookFailed onRetry={recipe.retry} />
			</StateFrame>
		)
	const loading =
		recipe.status === "loading" || queue.status === "loading" || note.status === "loading"
	return (
		<SkeletonGate loading={loading} skeleton={null}>
			{recipe.status !== "ready" ? null : !recipe.data ? (
				<StateFrame onClose={onLeave}>
					<CookNotFound onClose={onLeave} />
				</StateFrame>
			) : (
				<DoneView
					recipeId={recipeId}
					title={recipe.data.title}
					count={countFor(
						recipeId,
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
