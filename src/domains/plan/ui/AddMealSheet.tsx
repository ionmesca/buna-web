// "Add a meal" (native AddMealSheet, contract add-meal-sheet.md): recipe first (MealPicker), the when
// preset, one tap adds. From the tap until the answer the sheet holds a neutral "Adding…"; the toast
// with Undo and the glow where the row lands come from the Plan once the backend answers. Opened with
// a recipe (a Read page's Add to plan), the list drops away: when-bar, the recipe, and Add to plan.
import { useLayoutEffect, useRef, useState } from "react"
import { cn } from "@/design-system/cn"
import { Icon } from "@/design-system/icons/Icon"
import { useOwnClose } from "@/design-system/presence"
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/design-system/primitives/drawer"
import { type Day, relativeDay } from "../days"
import { type MealType, mealTypeLabel } from "../rows"
import { usePlanHost } from "./context"
import { MealPicker } from "./MealPicker"
import { ScheduleRecipe } from "./ScheduleRecipe"
import { WhenBar } from "./WhenBar"

export interface MealTargetChoice {
	date: Day
	mealType: MealType
}

/** From the tap until the answer (native confirmOverlay): the sheet's own ground over what is kept
 *  under it, and no green, because nothing has landed yet. The title and the ✕ stay above it, so a
 *  slow connection never holds the person here. */
function Adding({ title, place }: { title: string; place: [day: string, meal: string] }) {
	return (
		<div
			role="status"
			aria-label={`Adding ${title}. ${place.join(", ")}.`}
			className={cn(
				"absolute inset-0 flex flex-col items-center justify-center gap-lg rounded-t-panel p-xxl text-center desktop:rounded-panel",
				"bg-background/98 transition-opacity duration-(--dur-color) ease-out starting:opacity-0",
			)}
		>
			<span className="grid size-[66px] shrink-0 place-items-center rounded-full bg-muted text-[calc(26px/1.3)] text-label-secondary">
				<Icon name="add" />
			</span>
			<span className="text-row-title text-label-primary">Adding…</span>
			<span className="flex max-w-60 flex-col gap-0.5 text-subtitle text-label-secondary">
				<span className="line-clamp-2">{title}</span>
				<span>{place.join(" · ")}</span>
			</span>
		</div>
	)
}

/** What is kept under the "Adding…" is out of reach, the pressed row with it, so focus waits on the
 *  sheet. An add that fails gives it to the field again, or to the button that was pressed, unless it
 *  has gone to the ✕ meanwhile. */
function useFocusWhileAdding(adding: boolean) {
	const kept = useRef<HTMLDivElement>(null)
	const pressed = useRef<Element | null>(null)
	const sheet = () => kept.current?.closest<HTMLElement>("[role=dialog]")
	const waitOnSheet = () => {
		pressed.current = document.activeElement
		sheet()?.focus()
	}
	// biome-ignore lint/correctness/useExhaustiveDependencies: only as the add starts or ends
	useLayoutEffect(() => {
		const from = pressed.current
		if (adding || !from || document.activeElement !== sheet()) return
		const back = kept.current?.querySelector("input") ?? from
		if (back instanceof HTMLElement) back.focus()
	}, [adding])
	return [kept, waitOnSheet] as const
}

export function AddMealSheet({
	initial,
	recipeId,
	onClose: closeSheet,
	onAdded,
}: {
	initial: MealTargetChoice
	/** Already chosen (from its Read page): the sheet asks only when. */
	recipeId?: string | undefined
	onClose(): void
	/** The add landed: the Plan lights the row where it went. */
	onAdded(target: MealTargetChoice): void
}) {
	const host = usePlanHost()
	// Closed while it adds, it still says where the meal landed, and leaves the next sheet alone.
	const onClose = useOwnClose(closeSheet)
	const [when, setWhen] = useState(initial)
	const [query, setQuery] = useState("")
	const [adding, setAdding] = useState<string | null>(null)
	const [kept, waitOnSheet] = useFocusWhileAdding(adding !== null)
	const commit = async ({ recipeId, title }: { recipeId?: string; title: string }) => {
		if (adding) return
		waitOnSheet()
		setAdding(title)
		const slot = recipeId ? { ...when, recipeId } : { ...when, title }
		const result = await host.run("replace_slot", { slot })
		if (result.ok) {
			onAdded(when)
			onClose()
		} else setAdding(null)
	}
	const day = relativeDay(when.date, host.today)
	return (
		<Drawer open onOpenChange={(open) => !open && onClose()}>
			<DrawerContent
				data-testid="add-meal-sheet"
				size={recipeId ? "narrow" : "wide"}
				// The sheet holds its full height while it is open, so the field never moves as results
				// change. A chosen recipe needs only its rows.
				// While adding, what is kept under the overlay does not scroll either.
				className={cn(
					!recipeId && "h-[calc(100dvh-var(--spacing-xxl)*2)]",
					adding && "[&_[data-slot=drawer-body]]:overflow-hidden",
				)}
			>
				<DrawerHeader className="relative z-10">
					<DrawerTitle>Add a meal</DrawerTitle>
				</DrawerHeader>
				{/* Kept as it was under the "Adding…": an add that fails gives it all back. */}
				<div ref={kept} inert={adding !== null} className="flex shrink-0 flex-col gap-lg">
					<WhenBar today={host.today} {...when} onChange={setWhen} />
					{recipeId ? (
						<ScheduleRecipe
							recipeId={recipeId}
							when={`${day}, ${mealTypeLabel(when.mealType)}`}
							onAdd={(choice) => void commit(choice)}
						/>
					) : (
						<MealPicker query={query} onQuery={setQuery} onPick={(choice) => void commit(choice)} />
					)}
				</div>
				{adding ? <Adding title={adding} place={[day, mealTypeLabel(when.mealType)]} /> : null}
			</DrawerContent>
		</Drawer>
	)
}
