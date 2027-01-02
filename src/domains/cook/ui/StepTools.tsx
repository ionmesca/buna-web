// What a step takes that everyday pots and pans won't do for (the springform tin, the blender), over what goes in it. Rows as
// the ingredients', but nothing opens: there is nothing more to say about a tin. Two or more stand beside
// each other, so they never push the food off a phone (decision 2027-01-02-tools-a-recipe-needs).
import { cn } from "@/design-system/cn"
import { IngredientThumb } from "@/design-system/components/IngredientThumb"
import type { StepTool } from "./ingredients"

interface StepToolsProps {
	tools: StepTool[]
	/** The ink of the smaller words. */
	quiet: string
	/** Classes for a picture. */
	picture: string
}

const Picture = ({
	tool,
	size,
	className,
}: {
	tool: StepTool
	size: number
	className: string
}) => (
	<IngredientThumb
		bare
		icon="equipment"
		size={size}
		imageUrl={`/art/kitchen/${tool.key}.webp`}
		className={cn("rounded-none", className)}
	/>
)

export function StepTools({ tools, quiet, picture }: StepToolsProps) {
	if (!tools.length) return null
	const isOne = tools.length === 1
	return (
		<ul
			aria-label="Tools for this step"
			className={cn(
				!isOne &&
					// Two at most, and one where large text leaves no room for a word.
					"grid grid-cols-[repeat(auto-fill,minmax(max(40%,calc(var(--type-unit)*7.5)),1fr))] gap-x-lg gap-y-xs",
			)}
		>
			{tools.map((tool) =>
				isOne ? (
					<li key={tool.key} className="flex min-h-20 items-center gap-lg py-sm">
						<Picture tool={tool} size={60} className={picture} />
						{/* Too long for one line, the size goes under the name: neither ever breaks inside a word. */}
						<span className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-lg">
							<span className="max-w-full text-[calc(var(--type-unit)*1.1875)] leading-[calc(var(--type-unit)*1.5)] break-words">
								{tool.name}
							</span>{" "}
							{tool.size ? (
								<span className="tabular max-w-full text-[calc(var(--type-unit)*1.3125)] leading-[calc(var(--type-unit)*1.5625)] font-bold">
									{tool.size}
								</span>
							) : null}
						</span>
					</li>
				) : (
					<li key={tool.key} className="flex min-h-14 items-center gap-sm py-1.5">
						<Picture tool={tool} size={40} className={picture} />
						<span className="flex min-w-0 flex-1 flex-col">
							<span className="text-subtitle break-words">{tool.name}</span>{" "}
							{tool.size ? (
								<span className={cn("tabular text-footnote", quiet)}>{tool.size}</span>
							) : null}
						</span>
					</li>
				),
			)}
		</ul>
	)
}
