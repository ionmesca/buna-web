// The Read page's parts and the editor's rows: header, hero, bars, ingredients, steps, tips,
// nutrition, history, each import notice, and the loading, failed and missing states.
import type { Meta, StoryObj } from "@storybook/react-vite"
import { type ComponentProps, useState } from "react"
import { expect, screen, waitFor } from "storybook/test"
import type { UnitsLens } from "@/domains/measure"
import { answered, DemoParts, Gallery, State } from "../../../../fixtures/household/demo-world"
import { type Recipe, useCookHistory, useRecipe } from "../data"
import { DiscardDialog, Header } from "./EditChrome"
import { History, Nutrition } from "./Extras"
import { ImportNoticeCard } from "./ImportNotice"
import { Ingredients } from "./Ingredients"
import { type BarModel, DesktopReadBar, PhoneReadBar } from "./ReadBar"
import { Crumb } from "./ReadChrome"
import { ReadHeader } from "./ReadHeader"
import { FramedHero, PhoneHero } from "./ReadHero"
import { ReadFailed, ReadNotFound, ReadSkeleton } from "./ReadStates"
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
			<Nutrition recipe={it} desktop={false} />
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
	cart: { count: 2, run: nothing },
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
		</Gallery>
	),
}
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
			<State name="Loading, the title known">
				<ReadSkeleton titled />
			</State>
		</Gallery>
	),
}
export const LongTitle: Story = {
	render: recipe(LONG, (it) => <ReadHeader recipe={it} now={Date.now()} />),
}
