// The Groceries list: sections in store-walk or recipe order, each a marker and its rows. A tap
// sends the state the row should end in (not "flip"), so rapid taps settle on the last one; the
// row repaints from the optimistic answer in the same frame and never moves until Clear.
import { useId } from "react"
import { useRunAction } from "@/actions"
import type { UnitsLens } from "@/domains/measure"
import type { GroceryList as List } from "../data"
import { type Grouping, type Section, sectionsFor } from "../rules"
import { amountText } from "./amount"
import { GroceryRow, SectionHeader } from "./GroceryRow"

export function GroceryList({
	list,
	grouping,
	lens,
	onOpenSection,
}: {
	list: List
	grouping: Grouping
	lens: UnitsLens
	onOpenSection(section: Section): void
}) {
	const toggle = useRunAction("toggle_shopping_item")
	const remove = useRunAction("delete_shopping_item")
	const prefix = useId()
	return (
		<div className="flex flex-col">
			{sectionsFor(list.lines, grouping).map((section, index) => {
				const headingId = `${prefix}-${index}`
				return (
					<section key={`${grouping}:${section.id}`} aria-labelledby={headingId}>
						{index > 0 ? (
							<div aria-hidden="true" className="mt-lg h-px bg-divider desktop:hidden" />
						) : null}
						<SectionHeader
							section={section}
							index={index}
							headingId={headingId}
							onOpenActions={() => onOpenSection(section)}
						/>
						<ul>
							{section.rows.map((row) => (
								<li key={row.key}>
									<GroceryRow
										row={row}
										amount={amountText(row.amount, lens)}
										onToggle={() =>
											void toggle.run({ itemId: row.line.id, checked: !row.line.checked })
										}
										onRemove={() => void remove.run({ itemId: row.line.id, listId: list.listId })}
									/>
								</li>
							))}
						</ul>
					</section>
				)
			})}
		</div>
	)
}
