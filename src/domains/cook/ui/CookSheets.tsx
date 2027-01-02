// Steps | Ingredients, the whole recipe at hand without leaving the step: from the bottom on a phone, a
// dialog on a desktop. A step tapped there closes it while the wheel goes there; an ingredient opens. I closes it too.
import { useState } from "react"
import { SegmentedTabs, SegmentedTabsPanel } from "@/design-system/components/SegmentedTabs"
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/design-system/primitives/drawer"
import { IngredientsPanel, type IngredientsPanelProps, StepsList } from "./IngredientsPanel"

export type SheetTab = "steps" | "ingredients"

export function StepsSheet(
	props: IngredientsPanelProps & {
		/** The one that is open. */
		sheet: SheetTab | null
		onTab: (tab: SheetTab) => void
		onClose: () => void
		step: number
		onSelect: (step: number) => void
	},
) {
	const { sheet, onTab, onClose, step, onSelect, onOpen, ...panel } = props
	// An ingredient takes the focus with it into its own sheet.
	const [opens, setOpens] = useState(false)
	if (sheet && opens) setOpens(false)
	// It keeps its tab on its way out.
	const [tab, setTab] = useState<SheetTab>("steps")
	if (sheet && sheet !== tab) setTab(sheet)
	return (
		<Drawer open={sheet !== null} onOpenChange={(next) => !next && onClose()}>
			{/* Native's medium height at least, so the tabs stay put when the other list is shorter. */}
			<DrawerContent
				className="min-h-[50dvh]"
				finalFocus={opens ? "none" : undefined}
				onKeyDown={(event) => {
					if (!/^i$/i.test(event.key) || event.metaKey || event.ctrlKey) return
					event.preventDefault()
					onClose()
				}}
			>
				<DrawerHeader>
					<DrawerTitle>
						<span className="sr-only">Steps and ingredients, </span>
						{panel.recipe.title}
					</DrawerTitle>
				</DrawerHeader>
				<SegmentedTabs
					aria-label="Steps and ingredients"
					value={tab}
					onValueChange={onTab}
					items={[
						{ value: "steps", label: "Steps" },
						{ value: "ingredients", label: "Ingredients" },
					]}
				>
					<SegmentedTabsPanel value="steps" className="pt-md">
						<StepsList
							recipe={panel.recipe}
							lens={panel.lens}
							scale={panel.scale}
							step={step}
							onSelect={(i) => {
								onClose()
								onSelect(i)
							}}
						/>
					</SegmentedTabsPanel>
					<SegmentedTabsPanel value="ingredients" className="pt-md">
						<IngredientsPanel
							{...panel}
							onOpen={
								onOpen &&
								((ingredient, use) => {
									setOpens(true)
									onClose()
									onOpen(ingredient, use)
								})
							}
						/>
					</SegmentedTabsPanel>
				</SegmentedTabs>
			</DrawerContent>
		</Drawer>
	)
}
