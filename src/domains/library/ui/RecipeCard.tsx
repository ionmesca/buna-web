// A recipe in the Library (native RecipeCard.swift): the 4:3 photo, or the dish's plate when there
// is none or it fails; the title on up to two lines; "40 min · Italian" under it. The whole card is
// a link to the Read page; the ⋯ menu sits on the photo, outside the link. The list view's row says
// the same in one line, with the time and how often it was made in their own columns on desktop.
import type { ReactNode } from "react"
import { cn } from "@/design-system/cn"
import { DishPlate } from "@/design-system/components/DishPlate"
import { Thumb } from "@/design-system/components/Thumb"
import { formatMinutes, metaLine } from "../browse"
import type { LibraryRecipe } from "../types"
import { ActionLink, recipeHref } from "./ActionLink"

export interface RecipeCardProps {
	recipe: LibraryRecipe
	/** The ⋯ button and its menu. */
	menu?: ReactNode
	className?: string
}

const HOVER =
	"transition-[opacity] duration-(--dur-hover) ease-out [@media(hover:hover)]:hover:opacity-90"

export function RecipeCard({ recipe, menu, className }: RecipeCardProps) {
	const meta = metaLine(recipe)
	return (
		<article className={cn("relative flex min-w-0 flex-col", className)}>
			<ActionLink
				href={recipeHref(recipe.id)}
				action="open_recipe"
				input={{ recipeId: recipe.id }}
				className={cn("flex min-w-0 flex-col gap-sm rounded-card outline-offset-4", HOVER)}
			>
				{recipe.imageUrl ? (
					<Thumb
						src={recipe.imageUrl}
						alt=""
						dish={recipe.title}
						radius="card"
						className="aspect-[4/3] h-auto w-full"
					/>
				) : (
					<DishPlate dish={recipe.title} size="card" />
				)}
				<span className="flex min-w-0 flex-col gap-0.5 px-0.5">
					<span className="line-clamp-2 text-subtitle-strong text-label-primary [overflow-wrap:anywhere]">
						{recipe.title}
					</span>
					{meta ? <span className="truncate text-caption text-label-secondary">{meta}</span> : null}
				</span>
			</ActionLink>
			{menu ? <div className="absolute top-xs right-xs">{menu}</div> : null}
		</article>
	)
}

const madeLine = (recipe: LibraryRecipe) =>
	recipe.timesMade === 0 ? "" : recipe.timesMade === 1 ? "Made once" : `Made ${recipe.timesMade}×`

export function RecipeRow({ recipe, menu, className }: RecipeCardProps) {
	return (
		<li className={cn("flex min-h-(--touch-target) items-center gap-sm", className)}>
			<ActionLink
				href={recipeHref(recipe.id)}
				action="open_recipe"
				input={{ recipeId: recipe.id }}
				className={cn(
					"grid min-w-0 flex-1 grid-cols-[2.5rem_1fr] items-center gap-sm rounded-row py-xs outline-offset-2",
					"desktop:grid-cols-[2.5rem_1fr_9rem_6rem_6rem]",
					HOVER,
				)}
			>
				<Thumb src={recipe.imageUrl} alt="" dish={recipe.title} size={40} />
				<span className="flex min-w-0 flex-col">
					<span className="truncate text-row-title text-label-primary">{recipe.title}</span>
					<span className="truncate text-caption text-label-secondary desktop:hidden">
						{[metaLine(recipe), madeLine(recipe)].filter(Boolean).join(" · ")}
					</span>
				</span>
				<span className="hidden truncate text-subtitle text-label-secondary desktop:block">
					{recipe.cuisine ?? recipe.tags[0] ?? ""}
				</span>
				<span className="hidden text-subtitle text-label-secondary tabular-nums desktop:block">
					{recipe.minutes ? formatMinutes(recipe.minutes) : ""}
				</span>
				<span className="hidden text-subtitle text-label-secondary tabular-nums desktop:block">
					{madeLine(recipe)}
				</span>
			</ActionLink>
			{menu}
		</li>
	)
}
