// One evening: its table, what is on it, and the one or two things there are to do. Tonight's dinner is
// cooked, a suggestion is kept, an empty evening gets a dinner; anything else is the meal's own menu. A dish
// that clashes with an allergy says so first, and is swapped or called fine before anything else.
import type { ReactNode } from "react"
import { cn } from "@/design-system/cn"
import { Icon } from "@/design-system/icons/Icon"
import { Button, buttonVariants } from "@/design-system/primitives/button"
import { useInHand } from "@/lib/cook-in-hand"
import { useFocusKept } from "@/lib/focus-kept"
import { useReadyToCook } from "../data"
import type { Evening } from "../evenings"
import { cookHref, recipeHref } from "../links"
import { durationLabel, type PlanMeal } from "../rows"
import { decide, feedbackOn, rowState } from "../rules"
import { ClashLine, FineButton, useOnePress } from "./Allergy"
import { PlanLink, usePlanHost } from "./context"
import { Verdicts } from "./FeedbackControl"
import { SuggestedTag } from "./StatusMark"
import { TableSetting } from "./TableSetting"

/** A finger's button on a phone, the desktop's own size with a mouse. */
const BUTTON = "min-h-14 px-xl desktop:min-h-11 desktop:px-lg"

function Facts({ meal }: { meal: PlanMeal }) {
	const { ToBuy, navigate } = usePlanHost()
	const time = durationLabel(meal.totalMinutes)
	return (
		<p className="flex min-h-9 items-center justify-center gap-md text-subtitle text-label-secondary desktop:min-h-8">
			{time ? (
				<span className="tabular flex items-center gap-xs">
					<Icon name="clock" />
					{time}
				</span>
			) : null}
			{meal.status === "suggested" ? (
				<SuggestedTag status="suggested" />
			) : ToBuy && meal.recipeId ? (
				<ToBuy recipeId={meal.recipeId} title={meal.title} navigate={navigate} />
			) : null}
		</p>
	)
}

function Cook({ meal }: { meal: PlanMeal }) {
	const href = cookHref(meal)
	const waiting = useInHand(meal)
	useReadyToCook(meal)
	if (!href) return null
	return (
		<PlanLink
			href={href}
			className={cn(buttonVariants({ variant: "affirmative" }), BUTTON, "gap-sm")}
		>
			<Icon name="play" active />
			{waiting ? "Back to cooking" : "Cook"}
		</PlanLink>
	)
}

function Recipe({ meal }: { meal: PlanMeal }) {
	const host = usePlanHost()
	const href = recipeHref(meal)
	if (!href) return null
	return (
		<PlanLink
			href={href}
			onOpen={() => host.openRecipe(meal)}
			className={cn(buttonVariants(), BUTTON)}
		>
			Recipe
		</PlanLink>
	)
}

/** Another dinner in its place, where the agent offered one; else to another day. */
function Change({ meal }: { meal: PlanMeal }) {
	const host = usePlanHost()
	if (rowState(meal, host.today).canSwap)
		return (
			<Button className={BUTTON} onClick={() => host.openSwap(meal)}>
				Swap
			</Button>
		)
	return (
		<Button className={BUTTON} onClick={() => host.openMove(meal)}>
			Move
		</Button>
	)
}

/** Off this evening's table: another dish where the agent offered one, else none. */
function Instead({ meal }: { meal: PlanMeal }) {
	const host = usePlanHost()
	const { held } = useOnePress(meal.key)
	if (rowState(meal, host.today).canSwap) return <Change meal={meal} />
	const { slotId, dishId, date } = meal
	const remove = () => host.run("remove_slot", { slotId, ...(dishId ? { dishId } : {}), date })
	return (
		<Button className={BUTTON} onClick={() => void (held() || remove())}>
			Remove
		</Button>
	)
}

function Acts({ evening }: { evening: Evening }): ReactNode {
	const host = usePlanHost()
	const { meal, state, day } = evening
	if (!meal)
		return (
			<>
				<Button
					variant="affirmative"
					className={BUTTON}
					onClick={() => host.openAddMeal({ date: day, mealType: "dinner" })}
				>
					Pick a dinner
				</Button>
				{host.askAgent ? (
					<Button className={BUTTON} onClick={host.askAgent}>
						{host.ownAgent ? "Plan ahead" : "Ask Buna"}
					</Button>
				) : null}
			</>
		)
	if (meal.clashes)
		return (
			<>
				<Instead meal={meal} />
				<FineButton row={meal} className={BUTTON} />
			</>
		)
	if (state === "cooked")
		return (
			<Verdicts
				given={meal.sentiment}
				className={BUTTON}
				onGive={(said) => void host.run("save_cook_feedback", feedbackOn(meal, said))}
			/>
		)
	if (state === "suggested")
		return (
			<>
				<Button
					variant="affirmative"
					className={BUTTON}
					onClick={() => void host.run("set_slot_status", decide(meal, "accept"))}
				>
					Keep it
				</Button>
				<Change meal={meal} />
			</>
		)
	return (
		<>
			{day === host.today ? <Cook meal={meal} /> : null}
			<Recipe meal={meal} />
			{day === host.today ? null : <Change meal={meal} />}
		</>
	)
}

export function EveningTable({ evening, served = false }: { evening: Evening; served?: boolean }) {
	const { meal, state } = evening
	const acts = useFocusKept<HTMLDivElement>()
	return (
		<div className="flex flex-col items-center gap-xl text-center">
			<TableSetting key={evening.day} evening={evening} served={served} />
			<div className="flex flex-col items-center gap-md">
				<p className="text-balance text-display text-label-primary">
					{meal ? meal.title : "Nothing planned"}
				</p>
				{meal?.clashes ? (
					<ClashLine clashes={meal.clashes} className="py-sm text-balance" />
				) : meal && state !== "cooked" ? (
					<Facts meal={meal} />
				) : null}
				<div {...acts} className="flex flex-wrap justify-center gap-sm pt-xs">
					<Acts evening={evening} />
				</div>
			</div>
		</div>
	)
}
