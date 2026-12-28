// What is on its way into the Library, each with the one thing it needs from the person, and what was saved
// this week. A press on a row opens its review, its recipe, or its menu; a right-click or a long press opens
// the menu on any of them. A finished import leaves by itself after a week.
import { useState } from "react"
import { useRunAction } from "@/actions"
import { ListMotion } from "@/design-system/components/ListMotion"
import { PointerMenu } from "@/design-system/components/PointerMenu"
import { Button } from "@/design-system/primitives/button"
import { useImports } from "../data"
import { type ImportRow, importRow } from "../rules"
import type { ImportJob } from "../types"
import { DiscardQuestion, useDiscard } from "./ImportDiscard"
import { ImportMenu, ImportRowItem, useImportVerbs } from "./ImportRowItem"
import { onTheWay, Section } from "./RecipeRows"

interface AddedRecipesProps {
	onReview(jobId: string): void
	/** Reads a recipe beside the page, where there is room; else its own page opens. */
	onRead?(recipeId: string): void
	/** Asks for the text a post kept to itself. */
	onText(sourceUrl?: string): void
	/** Asks for photos instead. Absent where photos can't be sent. */
	onPhoto?(sourceUrl?: string): void
}

export function AddedRecipes({ onRead, ...asks }: AddedRecipesProps) {
	const imports = useImports()
	const openRecipe = useRunAction("open_recipe")
	/** The import whose menu is up, and the one it is asked to remove. */
	const [open, setOpen] = useState<string | null>(null)
	const [discarding, setDiscarding] = useState<string | null>(null)
	const { gone, discard } = useDiscard()
	const { mainOf, rowsOf } = useImportVerbs({ ...asks, onDiscard: setDiscarding })
	if (imports.status === "error")
		return (
			<div className="flex items-center justify-between gap-md">
				<p className="text-subtitle text-label-secondary">{imports.error.message}</p>
				<Button onClick={imports.retry}>Retry</Button>
			</div>
		)
	const now = Date.now()
	const jobs = imports.status === "ready" ? imports.data.filter((job) => job.id !== gone) : []
	const groups = [
		{ title: "On the way", jobs: onTheWay(jobs) },
		{ title: "Saved this week", jobs: jobs.filter((job) => job.status === "saved") },
	].filter((group) => group.jobs.length > 0)
	const menuOf = (id: string) => {
		const job = jobs.find((one) => one.id === id)
		const rows = job ? rowsOf(job, importRow(job, now)) : []
		return rows.length > 0 ? [{ rows }] : []
	}
	const press = (job: ImportJob, row: ImportRow) => {
		if (row.kind === "ready") return asks.onReview(job.id)
		if (row.kind !== "saved" || !job.recipeId) return setOpen(job.id)
		if (onRead) onRead(job.recipeId)
		else void openRecipe.run({ recipeId: job.recipeId })
	}
	const opened = jobs.find((job) => job.id === open)
	return (
		<>
			<ListMotion order={groups.flatMap((group) => group.jobs.map((job) => job.id))}>
				<PointerMenu sectionsFor={menuOf} className="flex flex-col gap-xl empty:hidden">
					{groups.map((group) => (
						<Section key={group.title} title={group.title}>
							<ul className="-mx-sm flex flex-col">
								{group.jobs.map((job) => {
									const row = importRow(job, now)
									return (
										<ImportRowItem
											key={job.id}
											{...{ job, row }}
											open={job.id === open}
											verb={mainOf(job, row)}
											onOpen={() => press(job, row)}
											onOptions={() => setOpen(job.id)}
										/>
									)
								})}
							</ul>
						</Section>
					))}
				</PointerMenu>
			</ListMotion>
			<ImportMenu
				row={opened ? importRow(opened, now) : null}
				sections={opened ? menuOf(opened.id) : []}
				onClose={() => setOpen(null)}
			/>
			<DiscardQuestion
				jobId={discarding}
				onClose={() => setDiscarding(null)}
				onDiscard={(jobId) => void discard(jobId)}
			/>
		</>
	)
}
