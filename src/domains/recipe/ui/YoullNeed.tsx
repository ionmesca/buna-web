// "You'll need": only what can stop a cook, before they start. A tin or a machine the steps can't do
// without, with its size; never a bowl, a knife, a pan or the oven (decision
// 2027-01-02-tools-a-recipe-needs). Most recipes have nothing to say here, and say nothing.
import { IngredientThumb } from "@/design-system/components/IngredientThumb"
import type { UnitsLens } from "@/domains/measure"
import { toolSizeText } from "@/lib/tool-size"
import type { Recipe } from "../data"
import { HEADING } from "./look"

export function YoullNeed({ tools, lens }: { tools: Recipe["tools"]; lens: UnitsLens }) {
	const needed = tools.filter((tool) => tool.needed)
	if (!needed.length) return null
	return (
		<section aria-labelledby="read-tools" className="flex flex-col gap-md">
			<h2 id="read-tools" className={HEADING}>
				You'll need
			</h2>
			<ul className="grid grid-cols-[repeat(auto-fill,minmax(calc(var(--type-unit)*6),1fr))] gap-x-sm gap-y-md">
				{needed.map((tool) => {
					const size = toolSizeText(tool, lens)
					return (
						<li key={tool.key} className="flex min-w-0 flex-col items-start">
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
