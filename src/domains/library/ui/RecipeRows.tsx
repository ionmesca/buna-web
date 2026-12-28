// The rows over Everything: what is on its way in, then what the Library puts forward (tonight.ts). Each is
// one line of the grid's own cards.
import { type ReactNode, useId } from "react"
import { ListMotion, listItem } from "@/design-system/components/ListMotion"
import { RecipeMenuArea } from "@/domains/recipe"
import type { Row } from "../tonight"
import type { Collection, ImportJob } from "../types"
import { ActionLink, collectionHref } from "./ActionLink"
import { ImportCard } from "./ImportCard"
import { HEADING, ROW, ROW_CARD } from "./layout"
import { type Beside, isRead, menuOf, RecipeItem } from "./RecipeGrid"

/** A row's name, and how many there are where that says something. */
export function RowHeading({
	id,
	count,
	children,
}: {
	id: string
	count?: string
	children: ReactNode
}) {
	return (
		<h2 id={id} className={HEADING}>
			{children}
			{count ? (
				<span className="font-normal text-label-secondary text-subtitle tabular"> {count}</span>
			) : null}
		</h2>
	)
}

export function Section({
	title,
	count,
	children,
}: {
	title: ReactNode
	count?: string
	children: ReactNode
}) {
	const id = useId()
	return (
		<section aria-labelledby={id} className="flex min-w-0 flex-col gap-md">
			<RowHeading id={id} count={count}>
				{title}
			</RowHeading>
			{children}
		</section>
	)
}

/** What is still being read, waits to be looked at, or didn't make it. */
export const onTheWay = (jobs: ImportJob[]) =>
	jobs.filter((job) => job.status !== "saved" && job.status !== "cancelled")

export function OnTheWay({
	jobs,
	now,
	...opens
}: {
	jobs: ImportJob[]
	now: number
	onReview(jobId: string): void
	/** What else one may need stands in Add a recipe. */
	onElsewhere(): void
}) {
	if (jobs.length === 0) return null
	return (
		<Section title="On the way" count={String(jobs.length)}>
			<ListMotion layout="grid" order={jobs.map((job) => job.id)}>
				<ul className={ROW}>
					{jobs.map((job) => (
						<li key={job.id} {...listItem(job.id)} className={ROW_CARD}>
							<ImportCard job={job} now={now} {...opens} />
						</li>
					))}
				</ul>
			</ListMotion>
		</Section>
	)
}

/** Cards in the first row that is on screen when the page is. */
const SOON = 6

export interface RecipeRowProps {
	row: Row
	trial?: Collection
	beside?: Beside
	/** It is on the first screenful. */
	first: boolean
	onPickCollections(recipe: { id: string; title: string }): void
}

export function RecipeRowOf({ row, trial, beside, first, onPickCollections }: RecipeRowProps) {
	const { recipes, title, collectionId } = row
	return (
		<Section
			title={
				collectionId ? (
					<ActionLink
						href={collectionHref(collectionId)}
						action="open_collection"
						input={{ collectionId }}
						className="rounded-chip outline-offset-4"
					>
						{title}
					</ActionLink>
				) : (
					title
				)
			}
		>
			<RecipeMenuArea recipeOf={menuOf({ recipes, trial, onPickCollections })}>
				<ListMotion layout="grid" order={recipes.map((recipe) => recipe.id)}>
					<ul className={ROW} data-row>
						{recipes.map((recipe, index) => (
							<RecipeItem
								key={recipe.id}
								recipe={recipe}
								view="grid"
								className={ROW_CARD}
								reading={isRead(recipe, beside?.reading)}
								soon={first && index < SOON}
								onRead={beside?.onRead}
							/>
						))}
					</ul>
				</ListMotion>
			</RecipeMenuArea>
		</Section>
	)
}
