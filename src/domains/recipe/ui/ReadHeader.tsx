// The top of the recipe (native RecipeBody.header): title, the facts, what the dish is, and why a
// planned meal is here. Title on cream, never over the food.
import type { CSSProperties, ReactNode } from "react"
import { cn } from "@/design-system/cn"
import { Icon, type IconName } from "@/design-system/icons/Icon"
import { longestWord } from "@/lib/longest-word"
import type { Recipe } from "../data"
import { shortDescription } from "../rules"
import { Facts } from "./Facts"

export interface PlanNote {
	/** "Tomorrow · Dinner": the day and the meal. */
	subtitle: string
	/** The agent's reason, when it gave one. */
	reason?: string
}

/** An advisory line in warning ink: the recipe is still readable, so never a banner. */
export function NoteLine({ icon, children }: { icon: IconName; children: ReactNode }) {
	return (
		<p className="flex items-start gap-xs text-caption text-warning-ink">
			<span className="pt-[2px]">
				<Icon name={icon} />
			</span>
			<span>{children}</span>
		</p>
	)
}

/** The page's one h1. On a phone a short name is set large, a long one keeps the page in sight, and one with a
 *  long word (or large letters) is set as large as that word has room. */
export function ReadTitle({ children }: { children: string }) {
	const length = children.length
	return (
		<h1
			style={{ "--word": longestWord(children) } as CSSProperties}
			className={cn(
				length <= 24 ? "[--most:2.5rem]" : length <= 48 ? "[--most:2rem]" : "[--most:1.75rem]",
				"text-[length:min(var(--most),max(1.5rem,calc((100vw-2.5rem)/(var(--word)*0.58))))]",
				"font-bold tracking-[-0.015em] text-balance wrap-break-word text-label-primary desktop:text-[2rem]",
				// After the sizes: merging takes a size to bring its own line height.
				"leading-[1.1] desktop:leading-[1.1]",
			)}
		>
			{children}
		</h1>
	)
}

export interface ReadHeaderProps {
	recipe: Recipe
	plan?: PlanNote
	/** The archived line's own action (Restore), when the household can restore it. */
	archivedAction?: ReactNode
	/** A later read failed; this is its retry (the page still shows what it had). */
	stale?: ReactNode
	/** The import's one note, under the title and facts (native RecipeBody's slot). */
	notice?: ReactNode
}

export function ReadHeader(props: ReadHeaderProps) {
	const { recipe, plan, archivedAction, stale, notice } = props
	const description = shortDescription(recipe.description)
	return (
		<header className="flex min-w-0 flex-col gap-xxl">
			<div className="flex flex-col gap-md">
				<ReadTitle>{recipe.title}</ReadTitle>
				<Facts recipe={recipe} />
				{description ? (
					<p className="max-w-(--measure-prose) pt-xs text-reading leading-prose text-pretty text-label-primary [overflow-wrap:anywhere]">
						{description}
					</p>
				) : null}
				{recipe.archivedAt !== undefined ? (
					<div className="flex flex-wrap items-center gap-sm">
						<NoteLine icon="archive">Archived</NoteLine>
						{archivedAction}
					</div>
				) : null}
				{stale ? (
					<div role="status" className="flex flex-wrap items-center gap-sm">
						<NoteLine icon="attention">Couldn't refresh this recipe</NoteLine>
						{stale}
					</div>
				) : null}
			</div>
			{notice}
			{plan ? (
				<div data-testid="recipe-plan-context" className="flex flex-col gap-xs">
					<p className="text-group-label text-label-secondary">{plan.subtitle}</p>
					{plan.reason ? <p className="text-subtitle text-label-primary">{plan.reason}</p> : null}
				</div>
			) : null}
		</header>
	)
}
