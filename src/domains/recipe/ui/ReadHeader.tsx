// The top of the recipe (native RecipeBody.header): title, the facts line, the source one tap away,
// the review note, the household's memory of it, and why a planned meal is here. Title on cream,
// never over the food.
import type { ReactNode } from "react"
import { cn } from "@/design-system/cn"
import { Icon, type IconName } from "@/design-system/icons/Icon"
import type { Recipe } from "../data"
import { factParts, householdLine, sourceGlyph, sourceName } from "../rules"

export interface PlanNote {
	/** "Tomorrow · Dinner": the day and the meal. */
	subtitle: string
	/** The agent's reason, when it gave one. */
	reason?: string
}

function FactsLine({ parts }: { parts: string[] }) {
	if (parts.length === 0) return null
	return (
		<p className="flex flex-wrap text-subtitle text-label-secondary">
			{parts.map((part, index) => (
				<span key={part} className="whitespace-nowrap">
					{index > 0 ? (
						<span aria-hidden className="px-sm">
							·
						</span>
					) : null}
					{part}
					{index < parts.length - 1 ? <span className="sr-only">,</span> : null}
				</span>
			))}
		</p>
	)
}

/** The source one tap away. Only a web link opens; any other kind shows the name alone, as the
 *  import review's credit does. */
function isWebLink(href: string) {
	try {
		const { protocol } = new URL(href)
		return protocol === "https:" || protocol === "http:"
	} catch {
		return false
	}
}

function SourceLine({ source }: { source: NonNullable<Recipe["source"]> }) {
	const href = source.url ?? source.embedUrl
	if (!href) return null
	const name = sourceName(source)
	const video = source.embedUrl !== undefined
	const web = isWebLink(href)
	const glyph = (
		<span className="text-label-secondary">
			<Icon name={sourceGlyph(source) as IconName} />
		</span>
	)
	if (!web)
		return (
			<p className="-mx-xs inline-flex max-w-full items-center gap-xs self-start px-xs py-xs text-label-primary">
				{glyph}
				<span className="truncate text-subtitle-strong">{name}</span>
			</p>
		)
	return (
		<a
			href={href}
			target="_blank"
			rel="noopener noreferrer"
			aria-label={video ? `Watch original by ${name}` : `Open original by ${name}`}
			className="-mx-xs inline-flex max-w-full items-center gap-xs self-start rounded-chip px-xs py-xs text-label-primary transition-[scale,opacity] duration-(--dur-press) ease-out active:scale-(--press-scale) active:opacity-(--press-opacity) [@media(hover:hover)]:hover:bg-fill-hover"
		>
			{glyph}
			<span className="truncate text-subtitle-strong">{name}</span>
			<span className="text-caption text-label-secondary">
				<Icon name={video ? "play" : "arrowUpRight"} />
			</span>
		</a>
	)
}

function Household({ recipe, now }: { recipe: Recipe; now: number }) {
	const line = householdLine(recipe, now)
	if (!line) return null
	const strong = (text: string) => <span className="font-semibold text-label-primary">{text}</span>
	return (
		<div className="flex flex-wrap items-center justify-between gap-x-sm gap-y-xs">
			<p className="sr-only">{line.spoken}</p>
			<p aria-hidden className="text-subtitle text-label-secondary">
				{line.timesMade === 0 ? (
					"Not cooked yet"
				) : (
					<>
						Made {strong(line.times)}
						{line.when ? (
							<>
								{" · last cooked "}
								{strong(line.when)}
							</>
						) : null}
					</>
				)}
			</p>
			{line.up > 0 || line.down > 0 ? (
				<p aria-hidden className="flex gap-sm text-caption font-semibold tabular">
					{line.up > 0 ? (
						<span className="flex items-center gap-xs text-status-success">
							<Icon name="thumbsUp" active />
							{line.up}
						</span>
					) : null}
					{line.down > 0 ? (
						<span className="flex items-center gap-xs text-status-error">
							<Icon name="thumbsDown" active />
							{line.down}
						</span>
					) : null}
				</p>
			) : null}
		</div>
	)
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

export interface ReadHeaderProps {
	recipe: Recipe
	now: number
	plan?: PlanNote
	/** The archived line's own action (Restore), when the household can restore it. */
	archivedAction?: ReactNode
	/** A later read failed; this is its retry (the page still shows what it had). */
	stale?: ReactNode
	/** The import's one note, under the title and facts (native RecipeBody's slot). */
	notice?: ReactNode
	className?: string
}

export function ReadHeader(props: ReadHeaderProps) {
	const { recipe, now, plan, archivedAction, stale, notice, className } = props
	return (
		<header className={cn("flex flex-col gap-xxl", className)}>
			<div className="flex flex-col gap-sm">
				{/* The recipe's name keeps native's 28 pt title on the desktop too (the compact frame's
				    title role is 24): the display role is that size in both densities. */}
				<h1 className="text-display text-balance text-label-primary">{recipe.title}</h1>
				<FactsLine parts={factParts(recipe)} />
				{recipe.source ? <SourceLine source={recipe.source} /> : null}
				{recipe.archivedAt !== undefined ? (
					<div className="flex flex-wrap items-center gap-sm">
						<NoteLine icon="archive">In your archive.</NoteLine>
						{archivedAction}
					</div>
				) : null}
				{stale ? (
					<div role="status" className="flex flex-wrap items-center gap-sm">
						<NoteLine icon="attention">Couldn't refresh this recipe.</NoteLine>
						{stale}
					</div>
				) : null}
				<Household recipe={recipe} now={now} />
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
