// A recipe in the Library (native RecipeCard.swift): the 4:3 photo, or the dish's plate when there
// is none or it fails; the title on up to two lines; "40 min · Italian" under it. The whole card is
// a link to the Read page; the ⋯ menu sits on the photo, outside the link. The list view's row says
// the same: the plan's row on a phone, and on the desktop one line with the cuisine, the time and
// how often it was made in their own columns. A pointer finds the ⋯ by resting on the recipe.
import type { ReactNode } from "react"
import { cn } from "@/design-system/cn"
import { DishPlate } from "@/design-system/components/DishPlate"
import { PHOTO_WASH } from "@/design-system/components/FadeImage"
import { Thumb } from "@/design-system/components/Thumb"
import { formatDuration } from "@/lib/duration"
import { metaLine } from "../browse"
import type { LibraryRecipe } from "../types"
import { ActionLink, recipeHref } from "./ActionLink"
import { CardText } from "./CardText"

export interface RecipeCardProps {
	recipe: LibraryRecipe
	/** Its photo is fetched at once (Thumb). */
	soon?: boolean
	/** The ⋯ button and its menu. */
	menu?: ReactNode
	/** It is the recipe read beside the list. */
	reading?: boolean
	/** Reads it beside the list; without this the link opens its page. */
	onRead?(recipeId: string): void
	className?: string
}

/** The photo keeps its wash while the card's menu is up. */
const WASH = cn(PHOTO_WASH, "in-data-menu-open:after:bg-fill-press")

const opens = ({ recipe, reading, onRead }: RecipeCardProps) => ({
	href: recipeHref(recipe.id),
	action: "open_recipe",
	input: { recipeId: recipe.id },
	onOpen: onRead && (() => onRead(recipe.id)),
	"aria-current": reading || undefined,
	"data-opens-beside": onRead && "",
})

/** The recipe read beside the grid wears a ring of ink around its picture; with the keys on it, their
 *  own ring around the card is enough. */
const RING =
	"in-[[aria-current]:not(:focus-visible)]:outline-2 in-[[aria-current]:not(:focus-visible)]:outline-offset-2 in-[[aria-current]:not(:focus-visible)]:outline-label-primary"

export function RecipeCard(props: RecipeCardProps) {
	const { recipe, soon, menu, className } = props
	return (
		<article className={cn("relative flex min-w-0 flex-col", className)}>
			<ActionLink
				{...opens(props)}
				className="press-scale group/card flex min-w-0 flex-col gap-sm rounded-card outline-offset-4"
			>
				{recipe.imageUrl ? (
					<Thumb
						src={recipe.imageUrl}
						alt=""
						dish={recipe.title}
						pale={recipe.drawn}
						soon={soon}
						radius="card"
						className={cn("aspect-[4/3] h-auto w-full", WASH, RING)}
					/>
				) : (
					<DishPlate dish={recipe.title} size="card" className={cn(WASH, RING)} />
				)}
				<CardText title={recipe.title} line={metaLine(recipe)} />
			</ActionLink>
			{menu ? <div className="absolute top-sm right-sm">{menu}</div> : null}
		</article>
	)
}

const madeLine = (recipe: LibraryRecipe) =>
	recipe.timesMade === 0
		? ""
		: recipe.timesMade === 1
			? "Cooked once"
			: `Cooked ${recipe.timesMade}×`

const FACT = "hidden truncate text-subtitle text-label-secondary desktop:block"
/** A narrow list keeps the title and the time. */
const LESSER = "desktop:hidden desktop:@2xl/rows:block"

export function RecipeRow(props: RecipeCardProps) {
	const { recipe, soon, menu, className } = props
	return (
		<div
			className={cn(
				"press-row flex items-center rounded-row in-data-menu-open:bg-muted has-data-open:bg-muted has-aria-[current]:bg-muted",
				className,
			)}
		>
			<ActionLink
				{...opens(props)}
				data-row-body
				className={cn(
					"grid min-w-0 flex-1 grid-cols-[4.25rem_1fr] items-center gap-lg rounded-row py-2.5 pl-xl outline-offset-[-2px]",
					"desktop:min-h-11 desktop:grid-cols-[1.75rem_1fr_5rem] desktop:gap-md desktop:@2xl/rows:grid-cols-[1.75rem_1fr_8rem_5rem_6rem] desktop:py-sm desktop:pl-sm",
				)}
			>
				<Thumb
					src={recipe.imageUrl}
					alt=""
					dish={recipe.title}
					pale={recipe.drawn}
					soon={soon}
					className="size-17 desktop:size-7 desktop:rounded-chip"
				/>
				<span className="flex min-w-0 flex-col gap-0.5">
					<span className="line-clamp-2 text-row-title text-label-primary desktop:line-clamp-1">
						{recipe.title}
					</span>
					<span className="truncate text-subtitle text-label-secondary desktop:hidden">
						{[metaLine(recipe), madeLine(recipe)].filter(Boolean).join(" · ")}
					</span>
				</span>
				<span className={cn(FACT, LESSER, "first-letter:uppercase")}>
					{recipe.cuisine ?? recipe.tags[0] ?? ""}
				</span>
				<span data-end="time" className={cn(FACT, "text-right tabular")}>
					{recipe.minutes ? formatDuration(recipe.minutes) : ""}
				</span>
				<span className={cn(FACT, LESSER, "text-right tabular")}>{madeLine(recipe)}</span>
			</ActionLink>
			{menu ? (
				<div
					data-end="menu"
					className="flex shrink-0 justify-center pr-xs pl-xs desktop:w-11 desktop:px-0"
				>
					{menu}
				</div>
			) : null}
		</div>
	)
}
