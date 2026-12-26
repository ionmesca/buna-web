// Cook's two sheets. Phone: ☰ opens Steps | Ingredients from the bottom; a step tapped there
// closes the sheet while the wheel scrolls to it. Desktop under 1100 px: Ingredients (I) slides
// in from the right over a scrim, the rail's side-sheet form; I or Esc closes it.
// The side sheet is Cook's own small UI SDK Dialog (no side variant exists in the design
// system yet; docs/decisions/2026-10-04-s7-cook-ui.md asks P0.2 to lift it).
import {
	Dialog,
	DialogBackdrop,
	DialogClose,
	DialogContent,
	DialogTitle,
} from "@ui-sdk/react/dialog"
import { useState } from "react"
import { SegmentedTabs, SegmentedTabsPanel } from "@/design-system/components/SegmentedTabs"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/design-system/primitives/drawer"
import { overPage } from "@/design-system/primitives/over-page"
import { SCRIM } from "@/design-system/primitives/surfaces"
import { IngredientsPanel, type IngredientsPanelProps, StepsList } from "./IngredientsPanel"

type Tab = "steps" | "ingredients"

export function StepsSheet(
	props: IngredientsPanelProps & {
		open: boolean
		onOpenChange: (open: boolean) => void
		step: number
		onSelect: (step: number) => void
	},
) {
	const { open, onOpenChange, step, onSelect, ...panel } = props
	const [tab, setTab] = useState<Tab>("steps")
	return (
		<Drawer open={open} onOpenChange={onOpenChange}>
			{/* Native's medium height at least, so the tabs stay put when the other list is shorter. */}
			<DrawerContent className="min-h-[50dvh]">
				<DrawerHeader>
					<DrawerTitle>
						<span className="sr-only">Steps and ingredients, </span>
						{panel.recipe.title}
					</DrawerTitle>
				</DrawerHeader>
				<SegmentedTabs
					aria-label="Steps and ingredients"
					value={tab}
					onValueChange={setTab}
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
								onOpenChange(false)
								onSelect(i)
							}}
						/>
					</SegmentedTabsPanel>
					<SegmentedTabsPanel value="ingredients" className="pt-md">
						<IngredientsPanel {...panel} />
					</SegmentedTabsPanel>
				</SegmentedTabs>
			</DrawerContent>
		</Drawer>
	)
}

const SIDE = [
	"fixed inset-y-0 right-0 left-auto flex w-[340px] max-w-[calc(100vw-var(--spacing-xxl)*2)] flex-col gap-md overflow-y-auto",
	"bg-surface px-xl pt-lg pb-10 text-label-primary outline-none shadow-[var(--shadow-hairline),var(--shadow-pop)]",
	"transition-[translate,opacity] duration-(--dur-sheet) ease-drawer",
	"data-starting-style:translate-x-full data-ending-style:translate-x-full data-ending-style:duration-(--dur-sheet-exit)",
	"motion-reduce:duration-(--dur-press) motion-reduce:data-starting-style:translate-x-0 motion-reduce:data-starting-style:opacity-0",
	"motion-reduce:data-ending-style:translate-x-0 motion-reduce:data-ending-style:opacity-0",
].join(" ")

export function IngredientsSideSheet(
	props: IngredientsPanelProps & { open: boolean; onOpenChange: (open: boolean) => void },
) {
	const { open, onOpenChange, ...panel } = props
	return (
		<Dialog container={overPage()} open={open} onOpenChange={onOpenChange}>
			<DialogBackdrop className={SCRIM} />
			<DialogContent
				className={SIDE}
				onKeyDown={(event) => {
					if ((event.key === "i" || event.key === "I") && !event.metaKey && !event.ctrlKey) {
						event.preventDefault()
						onOpenChange(false)
					}
				}}
			>
				<div className="flex items-center justify-between">
					<DialogTitle className="text-row-title">Ingredients</DialogTitle>
					<DialogClose
						aria-label="Close ingredients"
						render={
							<Button
								variant="chrome"
								size="icon"
								className="-mr-xs shadow-hairline text-label-secondary"
							/>
						}
					>
						<Icon name="close" size="md" />
					</DialogClose>
				</div>
				<IngredientsPanel {...panel} />
			</DialogContent>
		</Dialog>
	)
}
