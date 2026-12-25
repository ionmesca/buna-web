// The Read page's parts and the editor's rows: header, hero, bars, ingredients, steps, tips,
// nutrition, history, each import notice, and the loading, failed and missing states.
import type { Meta, StoryObj } from "@storybook/react-vite"
import { type ComponentProps, useState } from "react"
import { expect, screen, userEvent, waitFor } from "storybook/test"
import { LineRows } from "@/design-system/components/LineRows"
import { StepNumber } from "@/design-system/components/StepNumber"
import { TitleAndServes } from "@/design-system/components/TitleAndServes"
import type { UnitsLens } from "@/domains/measure"
import { answered, DemoParts, Gallery, State } from "../../../../fixtures/household/demo-world"
import {
	type Recipe,
	type RecipeEditSource,
	useCookHistory,
	useRecipe,
	useRecipeEditSource,
} from "../data"
import { draftFrom, draftProblem, MAX_SERVINGS, rowKey } from "../draft"
import { DiscardDialog, Header } from "./EditChrome"
import { IngredientRows } from "./EditIngredients"
import { History, Nutrition } from "./Extras"
import { ImportNoticeCard } from "./ImportNotice"
import { Ingredients } from "./Ingredients"
import { type BarModel, DesktopReadBar, PhoneReadBar } from "./ReadBar"
import { Crumb } from "./ReadChrome"
import { ReadColumns } from "./ReadColumns"
import { ReadHeader } from "./ReadHeader"
import { FramedHero, PhoneHero } from "./ReadHero"
import {
	HeaderSkeleton,
	IngredientsSkeleton,
	ReadFailed,
	ReadNotFound,
	StepsSkeleton,
} from "./ReadStates"
import { useReadState } from "./read-state"
import { GoodToKnow, Steps } from "./Steps"

const meta = { title: "Recipe" } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

const nothing = () => {}
const PHONE = { density: "comfortable", viewport: { value: "phone", isRotated: false } }
const DESKTOP = { density: "compact", viewport: { value: "desktop", isRotated: false } }
const back = { label: "Library", href: "/library", go: nothing }

const LONG =
	"slow-cooked-sicilian-aubergine-and-cherry-tomato-caponata-with-toasted-almonds-mint-and-torn-mozzarella"

function Of({ slug, children }: { slug: string; children(recipe: Recipe): React.ReactNode }) {
	const recipe = answered(useRecipe(slug))
	if (recipe === null) throw new Error(`The demo has no recipe at “${slug}”`)
	return recipe ? children(recipe) : null
}
const recipe = (slug: string, children: (recipe: Recipe) => React.ReactNode) => () => (
	<DemoParts path={`/recipes/${slug}`}>
		<Gallery>
			<Of slug={slug}>{children}</Of>
		</Gallery>
	</DemoParts>
)

export const HeaderOfARecipe: Story = {
	render: recipe("red-lentil-dal", (it) => <ReadHeader recipe={it} now={Date.now()} />),
}
export const HeaderOnThePlan: Story = {
	render: recipe("red-lentil-dal", (it) => (
		<ReadHeader
			recipe={it}
			now={Date.now()}
			plan={{ subtitle: "Dinner on Friday", reason: "You have the lentils already." }}
		/>
	)),
}

export const Heroes: Story = {
	render: recipe("red-lentil-dal", (it) => (
		<>
			<State name="Phone">
				<PhoneHero title={it.title} imageUrl={it.imageUrl} />
			</State>
			<State name="Phone, no photo">
				<PhoneHero title={it.title} />
			</State>
			<State name="Desktop">
				<FramedHero title={it.title} imageUrl={it.imageUrl} />
			</State>
			<State name="Desktop, no photo">
				<FramedHero title={it.title} />
			</State>
		</>
	)),
}

function IngredientList({ recipe: it, desktop }: { recipe: Recipe; desktop: boolean }) {
	const state = useReadState(it.servings ?? 4)
	const [lens, setLens] = useState<UnitsLens>("original")
	return (
		<Ingredients recipe={it} state={state} lens={lens} onPickLens={setLens} desktop={desktop} />
	)
}
export const IngredientsOnPhone: Story = {
	globals: PHONE,
	render: recipe("red-lentil-dal", (it) => <IngredientList recipe={it} desktop={false} />),
}
export const IngredientsOnDesktop: Story = {
	globals: DESKTOP,
	render: recipe("red-lentil-dal", (it) => <IngredientList recipe={it} desktop />),
}

const wide = (slug: string): Story => ({
	globals: DESKTOP,
	parameters: { layout: "fullscreen" },
	render: () => (
		<DemoParts path={`/recipes/${slug}`}>
			<div className="@container/read bg-background p-10">
				<Of slug={slug}>
					{(it) => (
						<ReadColumns
							hero={<FramedHero title={it.title} imageUrl={it.imageUrl} />}
							header={<ReadHeader recipe={it} now={Date.now()} />}
							ingredients={it.ingredients.length > 0 && <IngredientList recipe={it} desktop />}
						>
							<Steps recipe={it} />
						</ReadColumns>
					)}
				</Of>
			</div>
		</DemoParts>
	),
})
export const Columns = wide("red-lentil-dal")
export const ColumnsLongTitleNoSteps = wide(LONG)
export const ColumnsNoIngredients = wide("pizza-night")

export const Method: Story = {
	render: recipe("red-lentil-dal", (it) => (
		<>
			<Steps recipe={it} />
			<GoodToKnow
				tips={[
					"It thickens as it stands. Loosen it with a splash of hot water.",
					"Freezes well for three months.",
				]}
			/>
		</>
	)),
}

function Cooked({ id }: { id: string }) {
	const cooked = answered(useCookHistory(id))
	return cooked ? <History events={cooked} /> : null
}
export const Facts: Story = {
	render: recipe("red-lentil-dal", (it) => (
		<>
			<Nutrition recipe={it} />
			<Cooked id={it.id} />
		</>
	)),
}

const notice = (kind: ComponentProps<typeof ImportNoticeCard>["notice"]): Story => ({
	render: () => (
		<Gallery>
			<ImportNoticeCard notice={kind} onEdit={nothing} onArchive={nothing} onDismiss={nothing} />
		</Gallery>
	),
})
export const StepsWritten = notice("steps_written")
export const MethodMissing = notice("method_missing")
export const AmountsEstimated = notice("amounts_estimated")
export const StepsAndAmountsWritten = notice("steps_and_amounts_written")

const COOK: BarModel = { primary: { kind: "cook", run: nothing, shortcut: "C" } }
const TO_BUY: BarModel = { ...COOK, cart: { count: 6, run: nothing } }
const PLANNED: BarModel = { ...COOK, markCooked: nothing, swap: nothing }
const SUGGESTED: BarModel = {
	primary: { kind: "accept", run: nothing },
	swap: nothing,
}
// The phone's bar floats at the foot of the page, so each one has a story to itself.
const phoneBar = (model: BarModel): Story => ({
	globals: PHONE,
	render: () => <PhoneReadBar model={model} />,
})
export const PhoneBar = phoneBar(COOK)
export const PhoneBarToBuy = phoneBar(TO_BUY)
export const PhoneBarPlanned = phoneBar(PLANNED)
export const PhoneBarSuggested = phoneBar(SUGGESTED)

const BARS: Array<[string, BarModel]> = [
	["From the Library", COOK],
	["Something to buy", TO_BUY],
	["Planned today", PLANNED],
	["Suggested by Buna", SUGGESTED],
]
export const DesktopBars: Story = {
	globals: DESKTOP,
	render: () => (
		<div className="@container/read flex flex-col gap-xl">
			{BARS.map(([name, model]) => (
				<State key={name} name={name}>
					<DesktopReadBar model={model} leading={<Crumb back={back} title="Red lentil dal" />} />
				</State>
			))}
		</div>
	),
}

export const EditHeader: Story = {
	render: () => (
		<Gallery>
			<State name="Changed">
				<Header onCancel={nothing} save={{ onSave: nothing, disabled: false }} />
			</State>
			<State name="Nothing to save">
				<Header onCancel={nothing} save={{ onSave: nothing, disabled: true }} />
			</State>
			<State name="Saving">
				<Header busy onCancel={nothing} save={{ onSave: nothing, disabled: true }} />
			</State>
		</Gallery>
	),
}
function Editing({ slug, title }: { slug: string; title?: string }) {
	const source = answered(useRecipeEditSource(slug))
	return source ? <EditingRows source={source} title={title} /> : null
}
function EditingRows({ source, title }: { source: RecipeEditSource; title?: string }) {
	const [draft, setDraft] = useState(() => {
		const stored = draftFrom(source)
		return title === undefined ? stored : { ...stored, title }
	})
	return (
		<>
			<TitleAndServes
				title={draft.title}
				servings={draft.servings}
				max={MAX_SERVINGS}
				problem={draftProblem(draft)}
				onTitle={(title) => setDraft({ ...draft, title })}
				onServings={(servings) => setDraft({ ...draft, servings })}
			/>
			<IngredientRows
				rows={draft.ingredients}
				source={source.ingredients}
				onChange={(ingredients) => setDraft({ ...draft, ingredients })}
			/>
			<LineRows
				label="Steps"
				noun="Step"
				mark={(index) => <StepNumber>{index + 1}</StepNumber>}
				rows={draft.steps}
				blank={() => ({ key: rowKey(), text: "" })}
				onChange={(steps) => setDraft({ ...draft, steps })}
			/>
		</>
	)
}
const editing = (slug: string, title?: string): Story => ({
	render: () => (
		<DemoParts path={`/recipes/${slug}/edit`}>
			<Gallery>
				<Editing slug={slug} title={title} />
			</Gallery>
		</DemoParts>
	),
})
export const EditRows = editing("red-lentil-dal")
/** An amount with no food to go with: its row is marked until it has a name. */
export const EditWithoutAName: Story = {
	...EditRows,
	play: async () => {
		const name = await screen.findByLabelText("Ingredient 2")
		await userEvent.clear(name)
		await expect(name).toBeInvalid()
	},
}
export const EditRowsEmpty = editing("pizza-night")
export const EditWithoutATitle = editing("lentil-curry", "")

export const DiscardChanges: Story = {
	render: () => <DiscardDialog open onStay={nothing} onDiscard={nothing} />,
	play: () => waitFor(() => expect(screen.getByRole("alertdialog")).toBeVisible()),
}

export const States: Story = {
	render: () => (
		<Gallery>
			<State name="Failed">
				<ReadFailed onRetry={nothing} />
			</State>
			<State name="Not here">
				<ReadNotFound back={back} />
			</State>
			<State name="Loading">
				<div className="flex flex-col gap-xxl">
					<HeaderSkeleton />
					<IngredientsSkeleton />
					<StepsSkeleton />
				</div>
			</State>
		</Gallery>
	),
}
export const LongTitle: Story = {
	render: recipe(LONG, (it) => <ReadHeader recipe={it} now={Date.now()} />),
}
