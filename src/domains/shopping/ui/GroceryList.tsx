// The Groceries list: sections in store-walk or recipe order, each a marker and its rows. A tap
// sends the state the row should end in (not "flip"), so rapid taps settle on the last one; the
// row repaints from the optimistic answer in the same frame and never moves until Clear.
// The rows and markers wear the names GroceriesBody's ListMotion moves them by (`groceryOrder`).
import { useId } from "react"
import { useRunAction } from "@/actions"
import { listItem } from "@/design-system/components/ListMotion"
import { PointerMenu } from "@/design-system/components/PointerMenu"
import type { UnitsLens } from "@/domains/measure"
import { dishesOf } from "../bag"
import { type Grouping, movingKeys, type Section } from "../rules"
import { amountText } from "./amount"
import { GroceryRow, lineMenu } from "./GroceryRow"
import { SectionHeader } from "./SectionHeader"

/** More lines than the tallest phone shows. */
const SCREENFUL = 16

/** What is where, for ListMotion. */
export function groceryOrder(sections: Section[]): string[] {
	const keys = movingKeys(sections)
	return sections.flatMap((section, index) => [
		...(index > 0 ? [`#over ${section.id}`] : []),
		`#${section.id}`,
		...section.rows.map((row) => keys.get(row) ?? row.key),
	])
}

export function GroceryList({
	listId,
	sections,
	grouping,
	lens,
	desktop,
	open,
	dish,
	onOpen,
	onOpenSection,
}: {
	listId?: string
	sections: Section[]
	grouping: Grouping
	lens: UnitsLens
	desktop: boolean
	/** The line that is open by itself. */
	open: string | null
	/** Only this dish's things in colour. */
	dish: string | null
	onOpen(itemId: string): void
	onOpenSection(section: Section): void
}) {
	const toggle = useRunAction("toggle_shopping_item")
	const remove = useRunAction("delete_shopping_item")
	const keys = movingKeys(sections)
	const first = new Set(sections.flatMap((section) => section.rows).slice(0, SCREENFUL))
	const prefix = useId()
	const removeLine = (itemId: string) => remove.run({ itemId, listId })
	return (
		<PointerMenu
			sectionsFor={(id) => [{ rows: lineMenu(() => removeLine(id)) }]}
			className="flex flex-col"
		>
			{sections.map((section, index) => {
				const headingId = `${prefix}-${index}`
				return (
					<section key={`${grouping}:${section.id}`} aria-labelledby={headingId}>
						{index > 0 ? (
							<div
								aria-hidden="true"
								className="mt-lg h-px bg-divider desktop:hidden"
								{...listItem(`#over ${section.id}`)}
							/>
						) : null}
						<SectionHeader
							section={section}
							index={index}
							headingId={headingId}
							onOpenActions={() => onOpenSection(section)}
						/>
						<ul>
							{section.rows.map((row) => (
								<li key={row.key} {...listItem(keys.get(row) ?? row.key)}>
									<GroceryRow
										row={row}
										soon={first.has(row)}
										amount={amountText(row.amounts, lens)}
										desktop={desktop}
										open={open === row.line.id}
										aside={dish !== null && !dishesOf(row.line).some(({ id }) => id === dish)}
										onOpen={() => onOpen(row.line.id)}
										onToggle={() =>
											void toggle.run({ itemId: row.line.id, checked: !row.line.checked })
										}
										onRemove={() => removeLine(row.line.id)}
									/>
								</li>
							))}
						</ul>
					</section>
				)
			})}
		</PointerMenu>
	)
}
