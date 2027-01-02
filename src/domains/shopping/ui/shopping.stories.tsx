// Shopping's parts: a line in every state, a section band, the bag, one thing by itself, the shelf, the header controls and tabs, the pantry
// (list and the "Already in your pantry" panel), the menus and sheets, and the list's states.
import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect, screen, userEvent, waitFor } from "storybook/test"
import { AdaptiveMenu } from "@/design-system/components/AdaptiveMenu"
import { useDesktopFrame } from "@/design-system/frame"
import { Button } from "@/design-system/primitives/button"
import type { UnitsLens } from "@/domains/measure"
import { noteChanged } from "@/lib/just-changed"
import { DemoParts, Gallery, Ready, State } from "../../../../fixtures/household/demo-world"
import { SHARE_TOKEN } from "../../../../fixtures/household/shopping"
import { bagDishes } from "../bag"
import { type GroceryList as List, useGroceries, usePantry, usePantryExclusions } from "../data"
import { type Grocery, type Grouping, sectionsFor } from "../rules"
import { AddDrawer } from "./AddDrawer"
import { useBag } from "./Bag"
import { BagBeside, BagHeader, type Beside } from "./BagCard"
import { HeaderControls, StaleHint, TabRow } from "./Controls"
import { GroceryList } from "./GroceryList"
import { GroceryRow } from "./GroceryRow"
import { OpenItem } from "./ItemView"
import { PantryPanel } from "./PantryPanel"
import { PantryList } from "./PantryTab"
import { SectionMenu } from "./SectionMenu"
import { SharedListScreen } from "./SharedListScreen"
import { PantryShelf } from "./Shelf"
import { shoppingOptions } from "./shopping-options"
import { GroceriesEmpty, ListLoading, LoadFailure, PantryEmpty } from "./states"

const meta = { title: "Shopping" } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

const nothing = () => {}
const dialogOpens = () => waitFor(() => expect(screen.getByRole("dialog")).toBeVisible())
const PHONE = { density: "comfortable", viewport: { value: "phone", isRotated: false } }
const DESKTOP = { density: "compact", viewport: { value: "desktop", isRotated: false } }

const withList = (children: (list: List) => React.ReactNode) => () => (
	<DemoParts>
		<Ready load={useGroceries}>{children}</Ready>
	</DemoParts>
)
const line = (list: List, name: string): Grocery => {
	const found = list.lines.find((item) => item.name === name)
	if (!found) throw new Error(`No “${name}” on the demo's list`)
	return found
}

function Row({ item, amount, aside }: { item: Grocery; amount?: string; aside?: boolean }) {
	const [checked, setChecked] = useState(item.checked)
	return (
		<GroceryRow
			row={{ key: item.id, line: { ...item, checked }, amounts: [] }}
			amount={amount}
			aside={aside}
			desktop={useDesktopFrame()}
			onOpen={nothing}
			onToggle={() => setChecked((was) => !was)}
			onRemove={nothing}
		/>
	)
}

export const Lines: Story = {
	render: withList((list) => (
		<Gallery>
			<State name="With a picture and an amount">
				<Row item={line(list, "Limes")} amount="4" />
			</State>
			<State name="Bought">
				<Row item={line(list, "Cod fillets")} amount="500 g" />
			</State>
			<State name="No picture, no amount">
				<Row item={line(list, "Basil")} />
			</State>
			<State name="Two units with no total">
				<Row item={line(list, "Limes")} amount="120 g + 60 ml" />
			</State>
			<State name="A long name and two units">
				<Row
					item={{ ...line(list, "Olive oil"), name: "Extra virgin olive oil from Crete" }}
					amount="120 ml + 3 tbsp"
				/>
			</State>
			<State name="Another dish is looked for">
				<Row item={line(list, "Eggs")} amount="12" aside />
			</State>
			<State name="A long name">
				<Row
					item={{
						...line(list, "Olive oil"),
						name: "Extra virgin olive oil from the green bottle, the big one",
					}}
					amount="1 bottle"
				/>
			</State>
		</Gallery>
	)),
}

function Grouped({ list, grouping, dish }: { list: List; grouping: Grouping; dish?: string }) {
	const [open, setOpen] = useState<string | null>(null)
	return (
		<GroceryList
			listId={list.listId}
			sections={sectionsFor(list.lines, grouping)}
			grouping={grouping}
			lens="original"
			desktop={useDesktopFrame()}
			open={open}
			dish={dish ?? null}
			onOpen={setOpen}
			onOpenSection={nothing}
		/>
	)
}
const grouped = (grouping: Grouping) => withList((list) => <Grouped {...{ list, grouping }} />)
export const ByAisle: Story = { render: grouped("aisle") }
export const ByRecipe: Story = { render: grouped("recipe") }
export const ByAisleOnDesktop: Story = { globals: DESKTOP, render: grouped("aisle") }

/** One dish's things in colour, the others set aside. */
export const OneDish: Story = {
	globals: DESKTOP,
	render: withList((list) => (
		<Grouped {...{ list }} grouping="aisle" dish={bagDishes(list.lines)[0]?.id} />
	)),
}

/** The shell's card beside the list. */
const Card: Beside = ({ title, children }) => (
	<section
		aria-label={title}
		className="flex min-h-160 w-full max-w-140 flex-col rounded-panel bg-background shadow-hairline"
	>
		{children}
	</section>
)

function InTheBag({ lines, card }: { lines: Grocery[]; card?: boolean }) {
	const bag = useBag(lines)
	const [dish, setDish] = useState<string | null>(null)
	return card ? (
		<BagBeside bag={bag} Beside={Card} share={null} dish={dish} onDish={setDish} />
	) : (
		<BagHeader bag={bag} share={null} />
	)
}
const all = (list: List) => list.lines.map((item) => ({ ...item, checked: true }))

export const TheBag: Story = {
	render: withList((list) => (
		<Gallery>
			<State name="Some of it">
				<InTheBag lines={list.lines} />
			</State>
			<State name="Everything">
				<InTheBag lines={all(list)} />
			</State>
		</Gallery>
	)),
}
export const TheBagBesideTheList: Story = {
	globals: DESKTOP,
	render: withList((list) => <InTheBag lines={list.lines} card />),
}
export const TheFullBagBesideTheList: Story = {
	globals: DESKTOP,
	render: withList((list) => <InTheBag lines={all(list)} card />),
}

export const OneThing: Story = {
	globals: DESKTOP,
	render: withList((list) => (
		<OpenItem line={line(list, "Garlic")} lens="original" Beside={Card} onClose={nothing} />
	)),
}
export const OneThingOnThePhone: Story = {
	globals: PHONE,
	render: withList((list) => (
		<OpenItem
			line={line(list, "Cod fillets")}
			lens="original"
			Beside={undefined}
			onClose={nothing}
		/>
	)),
	play: () => dialogOpens(),
}

/** Buna just changed one line: its wash shows against the lines around it, then fades. */
export const JustChangedByBuna: Story = {
	render: grouped("aisle"),
	play: async ({ canvas, canvasElement }) => {
		const limes = await canvas.findByRole("button", { name: /^Limes/ })
		noteChanged([limes.dataset.line as string])
		await waitFor(() =>
			expect(canvasElement.querySelectorAll("[data-change-highlight][data-state=on]")).toHaveLength(
				1,
			),
		)
	},
}

export const Controls: Story = {
	render: () => (
		<DemoParts>
			<Gallery>
				{(["mobile", "desktop"] as const).map((frame) => (
					<State key={frame} name={`Header, ${frame}`}>
						<div className="flex">
							<HeaderControls
								frame={frame}
								tab="groceries"
								shareUrl="https://example.com/shopping/demo"
								filled
								lens="metric"
								onLens={nothing}
							/>
						</div>
					</State>
				))}
				<State name="Tabs with checked lines">
					<TabRow
						tab="groceries"
						onTab={nothing}
						grouping="aisle"
						onGrouping={nothing}
						checked={3}
						onClear={nothing}
					/>
				</State>
				<State name="Tabs on the pantry">
					<TabRow tab="pantry" onTab={nothing} onGrouping={nothing} checked={0} onClear={nothing} />
				</State>
				<State name="The list stopped keeping up">
					<StaleHint message="This list was last updated from the plan 2 hours ago." />
				</State>
			</Gallery>
		</DemoParts>
	),
}

const pantry = () => (
	<DemoParts>
		<Ready load={usePantry}>{(items) => <PantryList items={items} />}</Ready>
	</DemoParts>
)
export const Pantry: Story = { render: pantry }
export const PantryOnDesktop: Story = { globals: DESKTOP, render: pantry }

export const PantryShelves: Story = {
	globals: DESKTOP,
	render: () => (
		<DemoParts>
			<Ready load={usePantry}>
				{(items) => <PantryShelf items={items} Beside={Card} onUsed={nothing} />}
			</Ready>
		</DemoParts>
	),
}

function AlreadyThere() {
	return <PantryPanel items={usePantryExclusions()} onDismiss={nothing} headingId="already" />
}
export const AlreadyInYourPantry: Story = {
	render: () => (
		<DemoParts>
			<Gallery>
				<AlreadyThere />
			</Gallery>
		</DemoParts>
	),
}
export const SectionActions: Story = {
	globals: PHONE,
	render: withList((list) => (
		<SectionMenu
			open
			target={{ grouping: "aisle", id: "produce", title: "Produce" }}
			lines={list.lines}
			grouping="aisle"
			onClose={nothing}
		/>
	)),
	play: dialogOpens,
}
export const AddItem: Story = {
	render: () => (
		<DemoParts>
			<AddDrawer sheet="add-item" onClose={nothing} />
		</DemoParts>
	),
	play: dialogOpens,
}
/** The room's name on a phone, and what the list can do behind it. */
function Options() {
	const [grouping, setGrouping] = useState<Grouping>("aisle")
	const [lens, setLens] = useState<UnitsLens>("metric")
	return (
		<DemoParts>
			<AdaptiveMenu
				label="Shopping"
				trigger={<Button>Shopping</Button>}
				sections={shoppingOptions({
					grouping,
					onGrouping: setGrouping,
					lens,
					onLens: setLens,
					checked: 3,
					onClear: nothing,
				})}
			/>
		</DemoParts>
	)
}
export const OptionsOnThePhone: Story = {
	globals: PHONE,
	render: () => <Options />,
	play: async () => {
		await userEvent.click(await screen.findByRole("button", { name: "Shopping" }))
		await dialogOpens()
	},
}

/** The same three in the desktop's header. */
function Header() {
	const [grouping, setGrouping] = useState<Grouping>("aisle")
	const [lens, setLens] = useState<UnitsLens>("metric")
	return (
		<DemoParts>
			<div className="flex items-center gap-xs">
				<TabRow
					tab="groceries"
					onTab={nothing}
					grouping={grouping}
					onGrouping={setGrouping}
					checked={3}
					onClear={nothing}
				/>
				<HeaderControls
					frame="desktop"
					tab="groceries"
					shareUrl={null}
					filled
					lens={lens}
					onLens={setLens}
				/>
			</div>
		</DemoParts>
	)
}
const picks = (name: RegExp): Story => ({
	globals: DESKTOP,
	render: () => <Header />,
	play: async () => {
		await userEvent.click(await screen.findByRole("button", { name }))
		await waitFor(() => expect(screen.getByRole("menu")).toBeVisible())
	},
})
export const PickGrouping = picks(/^Group by/)
export const PickUnits = picks(/^Units/)

export const SharedList: Story = {
	parameters: { layout: "fullscreen" },
	render: () => (
		<DemoParts>
			<SharedListScreen shareToken={SHARE_TOKEN} />
		</DemoParts>
	),
	play: () => waitFor(() => expect(screen.getByText("Limes")).toBeVisible()),
}
export const SharedListGone: Story = {
	parameters: { layout: "fullscreen" },
	render: () => (
		<DemoParts>
			<SharedListScreen shareToken="turned-off" />
		</DemoParts>
	),
}

export const States: Story = {
	render: () => (
		<Gallery>
			<State name="Failed">
				<LoadFailure
					title="Couldn't load your list"
					message="Check your connection and try again."
					onRetry={nothing}
				/>
			</State>
			<State name="Nothing to buy">
				<GroceriesEmpty />
			</State>
			<State name="Empty pantry">
				<PantryEmpty />
			</State>
			<State name="Loading">
				<ListLoading label="Loading your list…" rows={3} />
			</State>
		</Gallery>
	),
}
