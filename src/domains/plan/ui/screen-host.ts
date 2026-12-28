// What the Plan's screen is given, and what its surfaces ask of it (PlanHost): how a meal, its recipe and its sheets open, in the
// URL or over the page, and how an action runs.
import { type ComponentType, type ReactNode, useMemo } from "react"
import { useRunner } from "@/actions"
import { useAssistant } from "@/backend"
import type { MenuSection } from "@/design-system/components/AdaptiveMenu"
import { mealParam, recipeHref } from "../links"
import type { PlanSearch, PlanSearchPatch } from "../search"
import type { PlanHost } from "./context"
import type { Beside } from "./Evenings"
import type { Opened } from "./PlanSheets"

export interface PlanScreenProps {
	search: PlanSearch
	/** Merge into the URL's search (undefined removes a key). */
	onSearch(patch: PlanSearchPatch): void
	navigate(to: string): void
	/** The shell's screen chrome: the title and, on the desktop, the tabs and controls beside it. */
	Frame?: ComponentType<{
		title: string
		tabs?: ReactNode
		/** On a phone, the round button beside your picture. */
		actions?: ReactNode
		/** What the room can do, behind its name on a phone. */
		options?: readonly MenuSection[]
		children: ReactNode
	}>
	/** The shell's card for what stands beside the list while nothing is open there (the desktop's). */
	Beside?: Beside
	/** What is still to buy for a recipe: the Shopping domain's own line. */
	ToBuy?: PlanHost["ToBuy"]
	/** What waits on a list nobody has ticked anything on: before the first dinner that comes first. */
	FreshList?: PlanHost["FreshList"]
	/** A meal's recipe reads beside the list (`?read=`) instead of opening its page (desktop). */
	onRead?(meal: string): void
	/** Closes the recipe that reads there. */
	onReadClose?(): void
}

export function useScreenHost(
	today: string,
	setOpened: (opened: Opened) => void,
	{ search, onSearch, navigate, onRead, onReadClose, ToBuy, FreshList, Beside }: PlanScreenProps,
): PlanHost {
	const runner = useRunner()
	const assistant = useAssistant()
	return useMemo<PlanHost>(
		() => ({
			today,
			openMeal: (row) => onSearch({ meal: mealParam(row) }),
			// Beside the list, the sheet it was opened from (if any) gives way to its recipe in one step.
			openRecipe: (row) => {
				const href = recipeHref(row)
				if (!href) return
				if (!onRead) return navigate(href)
				setOpened(null)
				onRead(mealParam(row))
			},
			reading: search.read,
			closeRecipe: onReadClose,
			eveningBeside: Beside !== undefined,
			openSwap: (row) => setOpened({ sheet: "swap", key: row.key }),
			openMove: (row) => setOpened({ sheet: "move", key: row.key }),
			openEvening: (day) => setOpened({ sheet: "evening", day }),
			openAddMeal: (target) =>
				onSearch({
					sheet: "add-meal",
					date: target?.date,
					slot: target?.mealType,
					recipe: target?.recipe,
				}),
			run: (name, input) => runner.run(name, input, { source: "pointer" }),
			navigate,
			ToBuy,
			FreshList,
			// The shell's plan_ahead, as the + has it: Ask with "Plan the next few days" typed in, or,
			// without Buna's assistant, a prompt copied for the person's own agent.
			askAgent: () => void runner.run("plan_ahead", {}, { source: "pointer" }),
			ownAgent: !assistant,
		}),
		[
			today,
			setOpened,
			search.read,
			onSearch,
			runner,
			navigate,
			onRead,
			onReadClose,
			assistant,
			ToBuy,
			FreshList,
			Beside,
		],
	)
}
