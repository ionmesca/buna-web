// The facts under a recipe's title, each an icon and a word with no outline: how long, how many
// calories, and whose recipe it is. The source alone goes somewhere, so it alone has an arrow.
import { cn } from "@/design-system/cn"
import { Icon, type IconName } from "@/design-system/icons/Icon"
import type { Recipe } from "../data"
import { recipeFacts, sourceGlyph, sourceName } from "../rules"

const FACT =
	"inline-flex max-w-full items-center gap-1.5 text-subtitle font-medium text-label-primary"
const GLYPH = "text-body text-label-secondary"

/** Only a web link opens; any other kind shows the name alone, as the import review's credit does. */
function isWebLink(href: string) {
	try {
		const { protocol } = new URL(href)
		return protocol === "https:" || protocol === "http:"
	} catch {
		return false
	}
}

function Source({ source }: { source: NonNullable<Recipe["source"]> }) {
	const href = source.url ?? source.embedUrl
	if (!href) return null
	const name = sourceName(source)
	const face = (
		<>
			<Icon name={sourceGlyph(source) as IconName} className={GLYPH} />
			<span className="truncate">{name}</span>
		</>
	)
	if (!isWebLink(href)) return <li className={FACT}>{face}</li>
	const video = source.embedUrl !== undefined
	return (
		<li className="flex min-w-0 max-w-full">
			<a
				href={href}
				target="_blank"
				rel="noopener noreferrer"
				aria-label={video ? `Watch original by ${name}` : `Open original by ${name}`}
				// A finger's room is outside its line, so the facts keep one pitch.
				className={cn(
					FACT,
					"press-scale relative min-w-0 rounded-xs after:absolute after:-inset-x-xs after:-inset-y-3 after:rounded-chip",
				)}
			>
				{face}
				<Icon
					name={video ? "play" : "arrowUpRight"}
					className="text-caption text-label-secondary"
				/>
			</a>
		</li>
	)
}

export function Facts({ recipe }: { recipe: Recipe }) {
	const facts = recipeFacts(recipe)
	if (facts.length === 0 && !recipe.source) return null
	return (
		<ul aria-label="Facts" className="flex flex-wrap gap-x-[18px] gap-y-sm">
			{facts.map(({ icon, text }) => (
				<li key={icon} className={cn(FACT, "whitespace-nowrap")}>
					<Icon name={icon} className={GLYPH} />
					{text}
				</li>
			))}
			{recipe.source ? <Source source={recipe.source} /> : null}
		</ul>
	)
}
