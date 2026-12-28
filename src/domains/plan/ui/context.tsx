// What every Plan surface below the screen shares: today, how to open a meal or its swap, how to
// run an action and how to move. The screen provides it; rows, cards, menus and sheets read it, so
// none of them knows about routes or the runner's setup.
import {
	type ComponentProps,
	type ComponentType,
	createContext,
	type MouseEvent,
	type ReactNode,
	useContext,
	useState,
} from "react"
import type { ActionResult } from "@/actions"
import { useScreenContext } from "@/context"
import { cn } from "@/design-system/cn"
import type { Day } from "@/lib/days"
import { useJustChanged } from "@/lib/just-changed"
import { mealParam } from "../links"
import type { PlanMeal } from "../rows"

export interface PlanHost {
	today: Day
	/** The resolve sheet for this meal (`?meal=`). */
	openMeal(row: PlanMeal): void
	/** The meal's recipe: its Read page, or the pane beside the list on desktop (`?read=`). */
	openRecipe(row: PlanMeal): void
	/** The meal whose recipe the pane reads (`<slotId>[:<dishId>]`), so its row shows as current. */
	reading?: string
	/** Closes that recipe. */
	closeRecipe?(): void
	/** The evenings stand beside the list; otherwise they are over it, and tonight's Cook is in it. */
	eveningBeside?: boolean
	openSwap(row: PlanMeal): void
	/** The move sheet: the meal to another day or meal type. */
	openMove(row: PlanMeal): void
	/** An evening's table, as a phone's sheet. */
	openEvening(day: Day): void
	/** The add-meal sheet, preset to a day, a meal or a recipe when given. */
	openAddMeal(target?: { date?: Day; mealType?: PlanMeal["mealType"]; recipe?: string }): void
	/** Runs a Plan action by name as the pointer. */
	run(name: string, input: unknown): Promise<ActionResult>
	/** What is still to buy for a recipe (the Shopping domain's own line), beside its time. */
	ToBuy?: ComponentType<{ recipeId: string; title: string; navigate(to: string): void }>
	/** How many lines wait on a list nobody has ticked anything on yet (the Shopping domain's own count). */
	FreshList?: ComponentType<{ children(lines: number): ReactNode }>
	/** Client-side navigation to a same-origin path. */
	navigate(to: string): void
	/** The agent plans ahead: opens Ask with "Plan the next few days" typed in, unsent, or copies a
	 *  prompt for the person's own agent on an install without Buna's assistant. */
	askAgent?: () => void
	/** No Buna assistant here: Plan ahead hands the planning to the person's own agent. */
	ownAgent?: boolean
}

const Context = createContext<PlanHost | null>(null)

export function PlanHostProvider({ host, children }: { host: PlanHost; children: ReactNode }) {
	return <Context.Provider value={host}>{children}</Context.Provider>
}

export function usePlanHost(): PlanHost {
	const host = useContext(Context)
	if (!host) throw new Error("usePlanHost needs <PlanHostProvider> above it")
	return host
}

/** When this meal last changed, for its wash: an add made here (`added`), or something Buna did. */
export function useMealChange(row: PlanMeal, added: number | null | undefined): number | null {
	const byBuna = useJustChanged(`${row.date}:${row.mealType}`) ?? 0
	const now = Math.max(added ?? 0, byBuna)
	// Only a later change is a new one: Buna's, once seen, leaves the older add behind.
	const [latest, setLatest] = useState(now)
	if (now > latest) setLatest(now)
	return Math.max(now, latest) || null
}

/** An in-app link: a real anchor (new tab, copy link) that moves without a reload on a plain click. */
export function PlanLink({
	href,
	onOpen,
	className,
	children,
	...rest
}: {
	href: string
	/** What a plain click does instead of moving to `href` (new tab and copy link keep the address). */
	onOpen?(): void
	className?: string
	children: ReactNode
	"data-row-body"?: string
	"data-opens-beside"?: string
} & Omit<ComponentProps<"a">, "href">) {
	const { navigate } = usePlanHost()
	const onClick = (event: MouseEvent<HTMLAnchorElement>) => {
		if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
			return
		event.preventDefault()
		if (onOpen) onOpen()
		else navigate(href)
	}
	return (
		<a href={href} onClick={onClick} className={cn(className)} {...rest}>
			{children}
		</a>
	)
}

/**
 * The body of a meal row or card: a link to the recipe while the meal is ahead and undecided, a
 * button that opens the meal's sheet otherwise (native Meal.rowTapOpensRecipe).
 */
export function MealBody({
	row,
	href,
	label,
	className,
	children,
}: {
	row: PlanMeal
	href: string | undefined
	label: string
	className: string
	children: ReactNode
}) {
	const host = usePlanHost()
	if (href)
		return (
			<PlanLink
				href={href}
				onOpen={() => host.openRecipe(row)}
				data-row-body=""
				// A held finger opens the meal's menu; it must not lift the link to drag it.
				className={cn("pointer-coarse:[-webkit-user-drag:none]", className)}
				aria-label={label}
				data-opens-beside=""
				aria-current={host.reading === mealParam(row) ? "true" : undefined}
			>
				{children}
			</PlanLink>
		)
	return (
		<button
			type="button"
			data-row-body=""
			className={className}
			aria-label={label}
			onClick={() => host.openMeal(row)}
		>
			{children}
		</button>
	)
}

/** What the agent's read tools see: up to twelve of the meals on screen, ids next to names. The
 *  view that renders them publishes them (one at a time is mounted). Titles can come from imported
 *  recipes, so the snapshot is marked untrusted. */
export function useShownMeals(rows: PlanMeal[]) {
	useScreenContext(
		"plan-meals",
		"plan",
		rows.slice(0, 12).map((r) => ({
			slotId: r.slotId,
			dishId: r.dishId ?? null,
			title: r.title,
			date: r.date,
			mealType: r.mealType,
			status: r.status,
		})),
		{ untrusted: true },
	)
}
