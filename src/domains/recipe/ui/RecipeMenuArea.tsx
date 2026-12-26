// The recipe menu of a list: one for all of its recipes, however many it draws. Two doors to the same
// rows: a recipe's ⋯ button (RecipeMore), and a right-click or a long press on the recipe, which
// opens there. Each recipe says who it is with `data-menu-for`, and wears `data-menu-open` while its
// menu is up, so nothing in the list is drawn again for a menu.
import {
	type ComponentProps,
	createContext,
	type ReactNode,
	useContext,
	useMemo,
	useRef,
	useState,
} from "react"
import { AdaptiveMenu } from "@/design-system/components/AdaptiveMenu"
import { opensMenu } from "@/design-system/components/menu-rows"
import { PointerMenu } from "@/design-system/components/PointerMenu"
import { useDesktopFrame } from "@/design-system/frame"
import { type RecipeMenuTarget, useRecipeMenu } from "./RecipeMenu"

/** A recipe in the list, and its name, the phone sheet's title. */
export type RecipeInList = RecipeMenuTarget & { title: string }

/** What every ⋯ of the list shares; it changes only with the frame. */
const MoreContext = createContext<ComponentProps<"button">>({})

export function RecipeMenuArea({
	recipeOf,
	children,
}: {
	recipeOf(recipeId: string): RecipeInList | undefined
	children: ReactNode
}) {
	const desktop = useDesktopFrame()
	const { sectionsOf, question } = useRecipeMenu()
	const [shown, setShown] = useState<{ id: string; open: boolean } | null>(null)
	const control = useRef<HTMLElement | null>(null)
	const mark = (open: boolean) => {
		control.current?.setAttribute("aria-expanded", String(open))
		control.current?.toggleAttribute("data-open", open)
	}
	const latest = useRef(mark)
	latest.current = mark
	const more = useMemo(
		() => ({
			"aria-haspopup": desktop ? ("menu" as const) : ("dialog" as const),
			"aria-expanded": false,
			...opensMenu(desktop, (button) => {
				const id = button.closest<HTMLElement>("[data-menu-for]")?.dataset.menuFor
				if (!id) return
				control.current = button
				latest.current(true)
				setShown({ id, open: true })
			}),
		}),
		[desktop],
	)
	const recipe = shown ? recipeOf(shown.id) : undefined
	const kept = useRef<RecipeInList | undefined>(undefined)
	if (recipe) kept.current = recipe
	const rows = (target: RecipeInList | undefined) => (target ? sectionsOf(target) : [])
	return (
		<>
			<PointerMenu sectionsFor={(id) => rows(recipeOf(id))}>
				<MoreContext value={more}>{children}</MoreContext>
			</PointerMenu>
			{shown && kept.current ? (
				<AdaptiveMenu
					label="Recipe actions"
					title={kept.current.title}
					align="end"
					sections={rows(kept.current)}
					open={shown.open}
					onOpenChange={(open) => {
						mark(open)
						setShown({ ...shown, open })
					}}
				/>
			) : null}
			{question}
		</>
	)
}

/** A recipe's ⋯ in the list: only a button, whose menu is the list's. */
export function RecipeMore(props: ComponentProps<"button">) {
	return <button type="button" {...useContext(MoreContext)} {...props} />
}
