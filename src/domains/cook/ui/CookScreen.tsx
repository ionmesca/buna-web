// The Cook route's screen: loads the recipe, the meal it belongs to and the last note, shows the
// skeleton, failure, not-found or no-steps states, and otherwise Cook. A new dish of the dinner is
// a new Cook (keyed by dish), starting at step 1 with the dinner's timers still running.
import { SkeletonGate } from "@/design-system/components/Skeleton"
import { useCookRecipe, useLastNote, useMealQueue } from "../data"
import type { MealAddress, QueueDish } from "../rules"
import { CookFailed, CookNotFound, CookSkeleton, NoSteps, StateFrame } from "./CookStates"
import { CookView } from "./CookView"

export interface CookScreenProps {
	recipeId: string
	meal?: MealAddress
	/** 1-based, as the URL reads. */
	step?: number
	servings?: number
	onStepChange?: (step: number) => void
	onClose: () => void
	onDone: () => void
	onNextDish: (dish: QueueDish) => void
}

export default function CookScreen(props: CookScreenProps) {
	const { recipeId, meal, onClose } = props
	const recipe = useCookRecipe(recipeId)
	const resolvedId = recipe.status === "ready" ? recipe.data?._id : undefined
	const queue = useMealQueue(resolvedId, meal)
	const note = useLastNote(resolvedId)
	if (recipe.status === "error")
		return (
			<StateFrame onClose={onClose}>
				<CookFailed onRetry={recipe.retry} />
			</StateFrame>
		)
	if (recipe.status === "ready" && !recipe.data)
		return (
			<StateFrame onClose={onClose}>
				<CookNotFound onClose={onClose} />
			</StateFrame>
		)
	const loading = recipe.status === "loading" || queue.status === "loading"
	return (
		<SkeletonGate loading={loading} skeleton={<CookSkeleton />}>
			{recipe.status !== "ready" || !recipe.data ? null : recipe.data.steps.length === 0 ? (
				<StateFrame onClose={onClose}>
					<NoSteps onClose={onClose} />
				</StateFrame>
			) : (
				<CookView
					key={`${recipe.data._id}/${meal?.dishId ?? ""}`}
					recipe={recipe.data}
					meal={meal}
					queue={queue.status === "ready" ? queue.data : undefined}
					lastNote={note.status === "ready" ? note.data : undefined}
					initialStep={props.step === undefined ? undefined : props.step - 1}
					servings={props.servings}
					onStepChange={props.onStepChange && ((step) => props.onStepChange?.(step + 1))}
					onClose={onClose}
					onDone={props.onDone}
					onNextDish={props.onNextDish}
				/>
			)}
		</SkeletonGate>
	)
}
