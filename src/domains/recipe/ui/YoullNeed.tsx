// "You'll need": only what can stop a cook, right before the steps. A tin or a machine they can't
// do without, with its size; never a bowl, a knife, a pan or the oven (decision
// 2027-01-02-tools-a-recipe-needs). Most recipes have nothing to say here, and say nothing.

import { cn } from "@/design-system/cn"
import { IngredientThumb } from "@/design-system/components/IngredientThumb"
import type { UnitsLens } from "@/domains/measure"
import { toolSizeText } from "@/lib/tool-size"
import type { Recipe } from "../data"
import { HEADING } from "./look"

const WRAPS =
	"grid grid-cols-[repeat(auto-fill,minmax(calc(var(--type-unit)*6),1fr))] gap-x-sm gap-y-md"

/** From three on, a phone keeps them in one row: three share its width, more go on past its edge with the next one showing. */
const ONE_ROW =
	"no-scrollbar max-desktop:-mx-xl max-desktop:snap-x max-desktop:scroll-px-xl max-desktop:grid-flow-col max-desktop:grid-cols-none max-desktop:overflow-x-auto max-desktop:px-xl"
const THREE =
	"max-desktop:auto-cols-[clamp(calc(var(--type-unit)*5),calc((100%-2*var(--spacing-sm))/3),calc(var(--type-unit)*6.5))]"
const MORE =
	"max-desktop:auto-cols-[clamp(calc(var(--type-unit)*5),29%,calc(var(--type-unit)*6.5))]"

export function YoullNeed({ tools, lens }: { tools: Recipe["tools"]; lens: UnitsLens }) {
	const needed = tools.filter((tool) => tool.needed)
	if (!needed.length) return null
	return (
		<section aria-labelledby="read-tools" className="flex flex-col gap-md">
			<h2 id="read-tools" className={HEADING}>
				You'll need
			</h2>
			<ul className={cn(WRAPS, needed.length > 2 && [ONE_ROW, needed.length > 3 ? MORE : THREE])}>
				{needed.map((tool) => {
					const size = toolSizeText(tool, lens)
					return (
						<li key={tool.key} className="flex min-w-0 snap-start flex-col items-start">
							<IngredientThumb
								bare
								icon="equipment"
								size={76}
								imageUrl={`/art/kitchen/${tool.key}.webp`}
								className="rounded-none"
							/>
							<span className="pt-xs text-subtitle text-balance text-label-primary">
								{tool.name}
							</span>{" "}
							{size ? (
								<span className="tabular text-footnote text-label-secondary">{size}</span>
							) : null}
						</li>
					)
				})}
			</ul>
		</section>
	)
}
