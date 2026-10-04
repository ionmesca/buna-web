// The agent's alternatives for a meal (native SwapDrawer, recipe-surfaces.md › Swap drawer):
// picking one IS the decision. One to three photo rows (thumb, title, time, the agent's reason in
// two lines at most), and a caption, not a button: skipping is how to ask for something else. The
// row sends the backend's own index, so the choice survives any reordering on screen.
import { useRunner } from "@/actions"
import { Thumb } from "@/design-system/components/Thumb"
import {
	Drawer,
	DrawerContent,
	DrawerDescription,
	DrawerHeader,
	DrawerTitle,
} from "@/design-system/primitives/drawer"
import { durationLabel, type PlanMeal } from "../rows"

export function SwapDrawer({
	row,
	onClose,
	onSwapped,
}: {
	row: PlanMeal
	onClose(): void
	/** The swap landed: the meal now holds this recipe (a Read page follows it). */
	onSwapped?(recipeId: string): void
}) {
	const runner = useRunner()
	const options = row.alternatives.slice(0, 3)
	const swap = (index: number) => {
		const chosen = row.alternatives.find((option) => option.index === index)
		void runner
			.run(
				"swap_slot_alternative",
				{
					slotId: row.slotId,
					alternativeIndex: index,
					...(row.dishId ? { dishId: row.dishId } : {}),
				},
				{ source: "pointer" },
			)
			.then((result) => {
				if (result.ok && chosen?.recipeId) onSwapped?.(chosen.recipeId)
			})
		onClose()
	}
	return (
		<Drawer open onOpenChange={(open) => !open && onClose()}>
			<DrawerContent data-testid="swap-drawer" className="pb-xxl">
				<DrawerHeader>
					<DrawerTitle>Instead of this meal</DrawerTitle>
				</DrawerHeader>
				<ul className="-mx-sm flex flex-col" aria-label={`Instead of ${row.title}`}>
					{options.map((option) => {
						const time = durationLabel(option.totalMinutes)
						return (
							<li key={option.index}>
								<button
									type="button"
									data-testid={`swap-option-${option.index}`}
									onClick={() => swap(option.index)}
									className="flex w-full cursor-pointer items-center gap-md rounded-row p-sm text-left hover:bg-fill-hover active:bg-muted"
								>
									<Thumb src={option.imageUrl} alt="" dish={option.title} size={72} />
									<span className="flex min-w-0 flex-1 flex-col gap-0.5">
										<span className="text-row-title text-label-primary">{option.title}</span>
										{time ? (
											<span className="text-subtitle text-label-secondary">{time}</span>
										) : null}
										{option.reason ? (
											<span className="line-clamp-2 text-subtitle text-label-secondary">
												{option.reason}
											</span>
										) : null}
									</span>
								</button>
							</li>
						)
					})}
				</ul>
				<DrawerDescription className="text-footnote">
					None of these? Skipping tells your agent to rethink this meal.
				</DrawerDescription>
			</DrawerContent>
		</Drawer>
	)
}
