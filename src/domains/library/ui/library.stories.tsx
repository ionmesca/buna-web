// The Library's parts: a recipe as a card and a row, an import in all thirteen of its states (card,
// row and drawer), collections, the toolbar and filters, the review's fields and every sheet.
import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect, screen, userEvent, waitFor } from "storybook/test"
import {
	DemoParts,
	Gallery,
	Ready,
	State,
	without,
} from "../../../../fixtures/household/demo-world"
import { filterFacets, type LibraryFilter, NO_FILTER } from "../browse"
import { useCollections, useImports, useLibrary } from "../data"
import { importRow } from "../rules"
import type { Collection, DraftLine, ImportJob, LibraryRecipe } from "../types"
import { CollectionActions } from "./CollectionActions"
import { CollectionCard, NewCollectionCard } from "./CollectionCard"
import { CollectionPicker } from "./CollectionPicker"
import { EmptyLibrary } from "./EmptyLibrary"
import { FilterChip, FilterDrawer } from "./FilterDrawer"
import { ImportCard } from "./ImportCard"
import { ImportReview } from "./ImportReview"
import { ImportDrawer, ImportRowItem } from "./ImportRowItem"
import { type ImportMode, ImportSheet } from "./ImportSheet"
import { LibraryToolbar, type LibraryView } from "./LibraryToolbar"
import { NameDrawer } from "./NameDrawer"
import { RecipeCard, RecipeRow } from "./RecipeCard"
import { GRID, GridSkeleton } from "./RecipeGrid"
import { RecipePicker } from "./RecipePicker"
import { ReviewLines } from "./ReviewLines"

const meta = { title: "Library" } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

const nothing = () => {}
const PHONE = { density: "comfortable", viewport: { value: "phone", isRotated: false } }
const DESKTOP = { density: "compact", viewport: { value: "desktop", isRotated: false } }
const dialogOpens = () => waitFor(() => expect(screen.getByRole("dialog")).toBeVisible())

const useRecipes = () => {
	const library = useLibrary()
	return library.status === "ready" ? { ...library, data: library.items } : library
}
const withRecipes = (children: (recipes: LibraryRecipe[]) => React.ReactNode) => () => (
	<DemoParts path="/library">
		<Ready load={useRecipes}>{children}</Ready>
	</DemoParts>
)
const withCollections = (children: (collections: Collection[]) => React.ReactNode) => () => (
	<DemoParts path="/library">
		<Ready load={useCollections}>{children}</Ready>
	</DemoParts>
)
const withImports = (children: (jobs: ImportJob[]) => React.ReactNode) => () => (
	<DemoParts path="/library/imports" scene="imports">
		<Ready load={useImports}>{children}</Ready>
	</DemoParts>
)

/** With a photo, without one, and with the longest title in the book. */
const samples = (recipes: LibraryRecipe[]) => {
	const [longest] = [...recipes].sort((a, b) => b.title.length - a.title.length)
	const others = recipes.filter((recipe) => recipe !== longest)
	return [
		...others.filter((recipe) => recipe.imageUrl).slice(0, 2),
		...others.filter((recipe) => !recipe.imageUrl).slice(0, 2),
		...(longest ? [longest] : []),
	]
}
const cards = withRecipes((recipes) => (
	<div className={GRID}>
		{samples(recipes).map((recipe) => (
			<RecipeCard key={recipe.id} recipe={recipe} />
		))}
	</div>
))
export const RecipeCards: Story = { globals: PHONE, render: cards }
export const RecipeCardsOnDesktop: Story = { globals: DESKTOP, render: cards }
const rows = withRecipes((recipes) => (
	<ul>
		{samples(recipes).map((recipe) => (
			<RecipeRow key={recipe.id} recipe={recipe} />
		))}
	</ul>
))
export const RecipeRows: Story = { globals: PHONE, render: rows }
export const RecipeRowsOnDesktop: Story = { globals: DESKTOP, render: rows }

export const ImportCards: Story = {
	render: withImports((jobs) => (
		<div className={GRID}>
			{jobs.map((job) => (
				<ImportCard key={job.id} job={job} onReview={nothing} onElsewhere={nothing} />
			))}
		</div>
	)),
}
export const ImportRows: Story = {
	render: withImports((jobs) => (
		<ul>
			{jobs.map((job) => (
				<ImportRowItem key={job.id} job={job} row={importRow(job, Date.now())} onOpen={nothing} />
			))}
		</ul>
	)),
}
const importDrawer = (is: (row: ReturnType<typeof importRow>) => boolean): Story => ({
	globals: PHONE,
	render: withImports((jobs) => {
		const job = jobs.find((each) => is(importRow(each, Date.now())))
		if (!job) return null
		return (
			<ImportDrawer
				job={job}
				row={importRow(job, Date.now())}
				onClose={nothing}
				onPasteCaption={nothing}
			/>
		)
	}),
	play: dialogOpens,
})
export const ImportWorking = importDrawer((row) => row.canStop)
export const ImportFailed = importDrawer((row) => row.canRetry)
export const ImportNeedsCaption = importDrawer((row) => row.kind === "needs_caption")

export const Collections: Story = {
	render: withRecipes((recipes) => {
		const covers = recipes.flatMap((recipe) => (recipe.imageUrl ? [recipe.imageUrl] : []))
		const card = { href: "/library", action: "open_library" }
		return (
			<div className={GRID}>
				<CollectionCard title="Weeknights" count={12} coverUrls={covers.slice(0, 4)} {...card} />
				<CollectionCard title="Two photos" count={2} coverUrls={covers.slice(0, 2)} {...card} />
				<CollectionCard title="One photo" count={1} coverUrls={covers.slice(0, 1)} {...card} />
				<CollectionCard title="No photos" count={3} coverUrls={[]} tagKind="unknown" {...card} />
				<CollectionCard title="Empty" count={0} coverUrls={[]} {...card} />
				<CollectionCard
					title="Imports"
					count={5}
					coverUrls={covers.slice(4, 8)}
					glyph="download"
					subtitle="2 need you"
					badgeCount={2}
					{...card}
				/>
				<CollectionCard
					title="Things to cook when everyone is finally home"
					count={48}
					coverUrls={covers.slice(8, 12)}
					{...card}
				/>
				<NewCollectionCard onCreate={nothing} />
			</div>
		)
	}),
}
export const CollectionMenu: Story = {
	render: withCollections((collections) => {
		const [own] = collections
		return own ? (
			<CollectionActions collection={own} collections={collections} onDelete={nothing} />
		) : null
	}),
	play: async () => userEvent.click(await screen.findByRole("button", { name: /actions/ })),
}

function Toolbar({ start }: { start: LibraryFilter }) {
	const [query, setQuery] = useState("")
	const [filter, setFilter] = useState(start)
	const [view, setView] = useState<LibraryView>("grid")
	return (
		<LibraryToolbar
			query={query}
			onQuery={setQuery}
			filter={filter}
			onFilter={setFilter}
			onOpenFilters={nothing}
			view={view}
			onView={setView}
		/>
	)
}
const toolbars = () => (
	<DemoParts path="/library">
		<Gallery>
			<State name="As it opens">
				<Toolbar start={NO_FILTER} />
			</State>
			<State name="Filtered">
				<Toolbar start={{ tags: ["quick"], maxMinutes: [30], cuisines: ["Italian"] }} />
			</State>
		</Gallery>
	</DemoParts>
)
export const Toolbars: Story = { globals: PHONE, render: toolbars }
export const ToolbarsOnDesktop: Story = { globals: DESKTOP, render: toolbars }

export const FilterChips: Story = {
	render: () => (
		<div className="flex gap-sm">
			<FilterChip label="Quick" selected onToggle={nothing} />
			<FilterChip label="Vegetarian" selected={false} onToggle={nothing} />
		</div>
	),
}
function Filters({ recipes }: { recipes: LibraryRecipe[] }) {
	const [filter, setFilter] = useState(NO_FILTER)
	return (
		<FilterDrawer
			open
			onOpenChange={nothing}
			facets={filterFacets(recipes)}
			filter={filter}
			onChange={setFilter}
		/>
	)
}
export const FilterSheet: Story = {
	globals: PHONE,
	render: withRecipes((recipes) => <Filters recipes={recipes} />),
	play: dialogOpens,
}

const importSheet = (mode: ImportMode): Story => ({
	render: () => (
		<DemoParts path="/library">
			<ImportSheet open mode={mode} onOpenChange={nothing} />
		</DemoParts>
	),
	play: dialogOpens,
})
export const ImportALink = importSheet("link")
export const ImportMany = importSheet("many")
export const ImportFromText = importSheet("text")

export const Review: Story = {
	render: withImports((jobs) => {
		const ready = jobs.find((job) => importRow(job, Date.now()).kind === "ready")
		return ready ? <ImportReview jobId={ready.id} onClose={nothing} /> : null
	}),
	play: async () => {
		await screen.findAllByRole("textbox")
	},
}
const LINES: DraftLine[] = [
	"1 red onion, finely sliced",
	"Olive oil",
	"2 × 400 g tins of chopped tomatoes, or six very ripe ones, skinned and seeded",
].map((text, index) => ({ key: `l${index}`, text, from: index }))
function Lines() {
	const [lines, setLines] = useState(LINES)
	return (
		<ReviewLines
			label="Ingredients"
			noun="Ingredient"
			lines={lines}
			doubted={new Set([1])}
			onChange={setLines}
		/>
	)
}
export const ReviewFields: Story = { render: () => <Lines /> }

export const AddToCollection: Story = {
	render: withRecipes(([recipe]) => <CollectionPicker recipe={recipe ?? null} onClose={nothing} />),
	play: dialogOpens,
}
export const AddRecipes: Story = {
	render: withCollections((collections) => (
		<RecipePicker collection={collections[0] ?? null} onClose={nothing} />
	)),
	play: dialogOpens,
}
export const NewCollection: Story = {
	render: withCollections((collections) => (
		<NameDrawer open onOpenChange={nothing} collections={collections} />
	)),
	play: dialogOpens,
}

export const Empty: Story = {
	render: () => (
		<DemoParts path="/library" arrange={without("recipes")}>
			<EmptyLibrary onImport={nothing} />
		</DemoParts>
	),
}
export const Loading: Story = { render: () => <GridSkeleton /> }
