// The Library's parts: a recipe as a card and a row, an import in all thirteen of its states (card,
// row and drawer), collections, the toolbar with its filter and cookie, the review's fields and every sheet.
import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect, screen, userEvent, waitFor } from "storybook/test"
import {
	type DemoOptions,
	DemoParts,
	Gallery,
	Ready,
	State,
	without,
} from "../../../../fixtures/household/demo-world"
import { type Facets, filterFacets, type LibraryFilter, NO_FILTER } from "../browse"
import { useCollections, useImports, useLibrary } from "../data"
import { FOODS } from "../foods"
import { type ImportRow, importRow } from "../rules"
import type { Collection, ImportJob, LibraryRecipe } from "../types"
import { AddRecipe } from "./AddRecipe"
import { CollectionActions } from "./CollectionActions"
import { CollectionCard, NewCollectionCard } from "./CollectionCard"
import { CollectionPicker } from "./CollectionPicker"
import { EmptyByHand, EmptyLibrary } from "./EmptyLibrary"
import { ImportCard } from "./ImportCard"
import { ImportReview } from "./ImportReview"
import { ImportMenu, ImportRowItem } from "./ImportRowItem"
import { ActiveFilters } from "./LibraryFilters"
import { LibraryToolbar } from "./LibraryToolbar"
import { GRID, ROWS } from "./layout"
import { NameDrawer } from "./NameDrawer"
import { RecipeCard, RecipeRow } from "./RecipeCard"
import { RecipePicker } from "./RecipePicker"
import { ActivitySkeleton, CollectionsSkeleton, LibrarySkeleton, ShelfSkeleton } from "./Skeletons"
import { type Card, Surprise, SurpriseMe, type SurpriseMeProps } from "./SurpriseMe"
import { WriteSheet, type Writing } from "./WriteSheet"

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
const withImports =
	(children: (jobs: ImportJob[]) => React.ReactNode, arrange?: DemoOptions["arrange"]) => () => (
		<DemoParts path="/library?sheet=import" scene="imports" arrange={arrange}>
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
	<ul className={ROWS}>
		{samples(recipes).map((recipe) => (
			<li key={recipe.id}>
				<RecipeRow recipe={recipe} />
			</li>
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
const NEEDS: Partial<Record<ImportRow["kind"], string>> = {
	ready: "Look",
	needs_caption: "Add the text",
	needs_text: "Add the text",
	failed: "Retry",
}
/** Every state, then a saved one, and a photo that fails. */
const importRows = withImports((jobs) => {
	const [ready] = jobs.filter((job) => job.imageUrl)
	const resting: ImportJob[] = ready
		? [
				{ ...ready, id: "saved", status: "saved" },
				{ ...ready, id: "broken", imageUrl: "/no-such-photo.jpg" },
			]
		: []
	return (
		<ul className={ROWS}>
			{[...jobs, ...resting].map((job) => {
				const row = importRow(job, Date.now())
				const label = NEEDS[row.kind]
				return (
					<ImportRowItem
						key={job.id}
						{...{ job, row }}
						verb={label ? { label, icon: "recipe", onSelect: nothing } : undefined}
						onOpen={nothing}
						onOptions={nothing}
					/>
				)
			})}
		</ul>
	)
})
export const ImportRows: Story = { globals: PHONE, render: importRows }
export const ImportRowsOnDesktop: Story = { globals: DESKTOP, render: importRows }
const importMenu = (is: (row: ReturnType<typeof importRow>) => boolean): Story => ({
	globals: PHONE,
	render: withImports((jobs) => {
		const job = jobs.find((each) => is(importRow(each, Date.now())))
		if (!job) return null
		return (
			<ImportMenu
				row={importRow(job, Date.now())}
				sections={[
					{
						rows: [
							{ label: "Add the text", icon: "paste", onSelect: nothing },
							{ label: "Copy link", icon: "copy", onSelect: nothing },
							{ label: "Remove", icon: "delete", destructive: true, onSelect: nothing },
						],
					},
				]}
				onClose={nothing}
			/>
		)
	}),
	play: dialogOpens,
})
export const ImportWorking = importMenu((row) => row.canStop)
export const ImportFailed = importMenu((row) => row.canRetry)
export const ImportNeedsCaption = importMenu((row) => row.kind === "needs_caption")

export const Collections: Story = {
	render: withRecipes((recipes) => {
		const covers = recipes.flatMap((recipe) => (recipe.imageUrl ? [recipe.imageUrl] : []))
		const card = { href: "/library", action: "open_library" }
		return (
			<div className={GRID}>
				<CollectionCard title="Weeknights" count={12} coverUrls={covers.slice(0, 4)} {...card} />
				<CollectionCard title="Two photos" count={2} coverUrls={covers.slice(0, 2)} {...card} />
				<CollectionCard title="Three photos" count={3} coverUrls={covers.slice(0, 3)} {...card} />
				<CollectionCard
					title="A photo that fails"
					count={1}
					coverUrls={["/no-such-photo.jpg"]}
					{...card}
				/>
				<CollectionCard title="One photo" count={1} coverUrls={covers.slice(0, 1)} {...card} />
				<CollectionCard title="No photos" count={3} coverUrls={[]} {...card} />
				<CollectionCard title="Empty" count={0} coverUrls={[]} {...card} />
				<CollectionCard
					title="Cooked"
					count={5}
					coverUrls={covers.slice(4, 8)}
					glyph="done"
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

const FACETS: Facets = {
	maxMinutes: [20, 30, 45],
	evening: true,
	foods: [...FOODS],
	cuisines: ["Fusion", "Greek", "Italian"],
	tags: ["batch cooking", "quick", "vegetarian"],
}
const NOTHING: Facets = { maxMinutes: [], evening: false, foods: [], cuisines: [], tags: [] }
interface ToolbarState {
	start: LibraryFilter
	facets?: Facets
	cookie?: SurpriseMeProps
}
const COOKIE: SurpriseMeProps = { onPress: nothing, open: false, disabled: false }
function Toolbar({ start, facets = FACETS, cookie = COOKIE }: ToolbarState) {
	const [query, setQuery] = useState("")
	const [filter, setFilter] = useState(start)
	return (
		<LibraryToolbar
			query={query}
			onQuery={setQuery}
			filter={filter}
			onFilter={setFilter}
			facets={facets}
			cookie={cookie}
		/>
	)
}
const toolbars = () => (
	<DemoParts path="/library">
		<Gallery>
			<State name="As it opens">
				<Toolbar start={NO_FILTER} />
			</State>
			<State name="Narrowed to one recipe">
				<Toolbar
					start={{ ...NO_FILTER, maxMinutes: [20] }}
					cookie={{ ...COOKIE, disabled: true }}
				/>
			</State>
			<State name="Too few recipes for a cookie">
				<Toolbar start={NO_FILTER} cookie={undefined} />
			</State>
			<State name="Nothing to narrow by">
				<Toolbar start={NO_FILTER} facets={NOTHING} />
			</State>
			<State name="What applies, over the recipes">
				<ActiveFilters
					filter={{ ...NO_FILTER, maxMinutes: [30], foods: ["beans"], tags: ["quick"] }}
					onFilter={nothing}
				/>
			</State>
		</Gallery>
	</DemoParts>
)
export const Toolbars: Story = { globals: PHONE, render: toolbars }
export const ToolbarsOnDesktop: Story = { globals: DESKTOP, render: toolbars }

const filters = (globals: Story["globals"]): Story => ({
	globals,
	render: withRecipes((recipes) => (
		<Toolbar
			start={{ ...NO_FILTER, maxMinutes: [30], tags: ["quick"] }}
			facets={filterFacets(recipes)}
		/>
	)),
	play: async () => {
		await userEvent.click(await screen.findByRole("button", { name: /^Filters/ }))
		await dialogOpens()
	},
})
export const FilterSheet = filters(PHONE)
export const FilterPopover = filters(DESKTOP)

const Beside: Card = ({ title, children }) => (
	<aside
		aria-label={title}
		className="flex h-160 w-110 max-w-full flex-col rounded-card bg-background shadow-hairline"
	>
		{children}
	</aside>
)
const cookie = (card?: Card) =>
	withRecipes((recipes) => (
		<div className="flex flex-col gap-lg p-lg">
			<SurpriseMe {...COOKIE} />
			<Surprise dish={recipes[3]} next={nothing} onClose={nothing} onRead={nothing} Card={card} />
		</div>
	))
export const Cookie: Story = { globals: PHONE, render: cookie(), play: dialogOpens }
export const CookieOnDesktop: Story = { globals: DESKTOP, render: cookie(Beside) }

/** With what is on its way, and with nothing yet. */
const adding = (Shell?: Card, arrange?: DemoOptions["arrange"]) => () => (
	<DemoParts path="/library" scene={arrange ? undefined : "imports"} arrange={arrange}>
		<AddRecipe open {...(Shell ? { Card: Shell } : {})} onClose={nothing} onReview={nothing} />
	</DemoParts>
)
export const AddARecipe: Story = { globals: PHONE, render: adding(), play: dialogOpens }
export const AddTheFirstRecipe: Story = {
	globals: PHONE,
	render: adding(undefined, without("importJobs")),
	play: dialogOpens,
}
export const AddARecipeOnDesktop: Story = { globals: DESKTOP, render: adding(Beside) }

const writeSheet = (writing: Writing): Story => ({
	render: () => (
		<DemoParts path="/library">
			<WriteSheet writing={writing} onClose={nothing} />
		</DemoParts>
	),
	play: dialogOpens,
})
export const WriteARecipe = writeSheet({ mode: "text" })
export const AddTheText = writeSheet({ mode: "caption" })
export const HalfToldRecipe: Story = {
	...WriteARecipe,
	play: async () => {
		await userEvent.type(await screen.findByLabelText("Recipe"), "Grandma's lentil soup.")
		await userEvent.keyboard("{Escape}")
		await waitFor(() => expect(screen.getByRole("alertdialog")).toBeVisible())
	},
}

const review = (jobs: ImportJob[]) => {
	const ready = jobs.find((job) => importRow(job, Date.now()).kind === "ready")
	return ready ? <ImportReview jobId={ready.id} onClose={nothing} /> : null
}
export const Review: Story = {
	render: withImports(review),
	play: async () => {
		await screen.findAllByRole("textbox")
	},
}
export const ReviewNotSaved: Story = {
	render: withImports(review, (fake) =>
		fake.failNext("importJobs:saveImportedRecipe", new Error("Server Error")),
	),
	play: async () => {
		await userEvent.click(await screen.findByRole("button", { name: "Save" }))
		await expect(await screen.findByRole("alert")).toBeVisible()
	},
}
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
export const EmptyWithoutAssistant: Story = {
	render: () => (
		<DemoParts path="/library" arrange={without("recipes")}>
			<EmptyByHand />
		</DemoParts>
	),
}
const loading = () => (
	<Gallery>
		<State name="The Library">
			<LibrarySkeleton view="grid" rows />
		</State>
		<State name="Searched, as a list">
			<LibrarySkeleton view="list" rows={false} />
		</State>
		<State name="The collections">
			<CollectionsSkeleton />
		</State>
		<State name="A collection">
			<ShelfSkeleton />
		</State>
		<State name="Activity">
			<ActivitySkeleton />
		</State>
	</Gallery>
)
export const Loading: Story = { globals: PHONE, render: loading }
export const LoadingOnDesktop: Story = { globals: DESKTOP, render: loading }
