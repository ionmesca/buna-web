// One day of the calendar: its dishes under each other, each the way to its recipe. A day still to come
// with nothing on it is an empty table, and any day still to come can take a meal.
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import type { Day } from "@/lib/days"
import { recipeHref } from "../links"
import { type PlanMeal, rowLine } from "../rows"
import { ClashLine } from "./Allergy"
import { MealBody, usePlanHost } from "./context"
import { DishPicture, useDishPictures } from "./DishPicture"
import { spokenRow } from "./MealRow"
import { SuggestedTag } from "./StatusMark"
import { TableSetting } from "./TableSetting"

function DayDish({ meal }: { meal: PlanMeal }) {
	const { today } = usePlanHost()
	const { framed, ...picture } = useDishPictures(meal)
	return (
		<li className="w-full">
			<MealBody
				row={meal}
				href={recipeHref(meal)}
				label={spokenRow(meal, today, true)}
				className="press-scale flex w-full cursor-pointer flex-col items-center gap-lg rounded-card text-center"
			>
				<DishPicture {...picture} className={framed ? "w-4/5" : "w-52"} />
				<span className="flex flex-col items-center gap-0.5">
					<span className="text-balance text-heading text-label-primary">{meal.title}</span>
					{meal.clashes ? (
						<ClashLine clashes={meal.clashes} />
					) : (
						<span className="tabular text-subtitle text-label-secondary">
							{rowLine(meal, today, false)}
						</span>
					)}
					<SuggestedTag status={meal.status} />
				</span>
			</MealBody>
		</li>
	)
}

export function DayMeals({ day, meals }: { day: Day; meals: PlanMeal[] }) {
	const host = usePlanHost()
	return (
		<div className="flex flex-1 flex-col items-center justify-center gap-xxl px-xl pt-lg pb-xl">
			{meals.length ? (
				<ul className="flex w-full flex-col items-center gap-xxl">
					{meals.map((meal) => (
						<DayDish key={meal.key} meal={meal} />
					))}
				</ul>
			) : (
				<div className="flex w-full flex-col gap-xl text-center">
					<TableSetting />
					<p className="text-heading text-label-primary">Nothing planned</p>
				</div>
			)}
			{day >= host.today ? (
				<Button
					className="min-h-14 gap-sm px-xl desktop:min-h-11 desktop:px-lg"
					onClick={() => host.openAddMeal({ date: day })}
				>
					<Icon name="add" />
					Add a meal
				</Button>
			) : null}
		</div>
	)
}
