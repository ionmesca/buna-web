// A loaded Read page (native RecipeBody inside RecipeReadView): header, ingredients, steps, good to
// know, nutrition and history, with the bar and the menu. Publishes the recipe on screen, so the
// "+" doors and the C key (Cook) act on it.
import { type ReactNode, useEffect } from "react"
import { realClock } from "@/backend"
import { useScreenContext } from "@/context"
import { Button } from "@/design-system/primitives/button"
import { useUnits } from "@/domains/measure"
import { type Recipe, useCookHistory, usePantryEntries } from "../data"
import type { RecipeMenuContext } from "../menu"
import { missingIngredients } from "../rules"
import { SCREEN_KEY } from "../screen"
import { History, Nutrition } from "./Extras"
import { ImportNotice } from "./ImportNotice"
import { Ingredients } from "./Ingredients"
import { type BarModel, PhoneReadBar } from "./ReadBar"
import { BackLink, CloseButton, Crumb, DesktopPage, MenuTrigger, PhonePage } from "./ReadChrome"
import { ReadHeader } from "./ReadHeader"
import { FramedHero, PhoneHero } from "./ReadHero"
import { RecipeMenu } from "./RecipeMenu"
import { useReadActions } from "./read-actions"
import type { ReadPageProps } from "./read-page-props"
import { useReadState } from "./read-state"
import { GoodToKnow, Steps } from "./Steps"

type Props = Omit<ReadPageProps, "recipe"> & {
	recipe: Recipe
	desktop: boolean
	/** A later read failed: the page keeps what it showed and offers this. */
	onRetry?(): void
}

function useMissing(recipe: Recipe, enabled: boolean) {
	const pantry = usePantryEntries(enabled)
	if (!enabled || pantry.status !== "ready") return undefined
	return missingIngredients(recipe.ingredients, pantry.data).length
}

interface Parts {
	header: ReactNode
	ingredients: ReactNode
	rest: ReactNode
	menu: ReactNode
	model: BarModel
}

function PhoneLayout({ props, parts }: { props: Props; parts: Parts }) {
	const { recipe } = props
	return (
		<PhonePage
			hero={<PhoneHero title={recipe.title} imageUrl={recipe.imageUrl} />}
			back={
				props.back ? (
					<BackLink circle overPhoto={Boolean(recipe.imageUrl)} back={props.back} />
				) : undefined
			}
			menu={parts.menu}
			bar={<PhoneReadBar model={parts.model} />}
		>
			<div className="flex flex-col gap-xxl">
				{parts.header}
				{parts.ingredients}
				{parts.rest}
			</div>
		</PhonePage>
	)
}

function DesktopLayout({ props, parts }: { props: Props; parts: Parts }) {
	const { recipe } = props
	const pane = props.layout === "pane"
	return (
		<DesktopPage
			model={parts.model}
			menu={parts.menu}
			leading={<Crumb back={props.back} title={recipe.title} />}
			trailing={pane && props.onClose ? <CloseButton onClick={props.onClose} /> : null}
		>
			<div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-5 @min-[900px]/read:grid-cols-[minmax(0,1fr)_40%] @min-[900px]/read:gap-x-10">
				{parts.header}
				<FramedHero title={recipe.title} imageUrl={recipe.imageUrl} className="justify-self-end" />
			</div>
			<div className="mt-xxl flex flex-col gap-xxl @min-[900px]/read:mt-12 @min-[900px]/read:grid @min-[900px]/read:grid-cols-[340px_minmax(0,1fr)] @min-[900px]/read:items-start @min-[900px]/read:gap-x-12">
				<div className="@min-[900px]/read:sticky @min-[900px]/read:top-16">{parts.ingredients}</div>
				<div className="flex min-w-0 flex-col gap-xxl @min-[900px]/read:max-w-[calc(68ch+50px)]">
					{parts.rest}
				</div>
			</div>
		</DesktopPage>
	)
}

function menuContext(recipe: Recipe, plan: Props["plan"], filing: Props["filing"]) {
	const trial = filing?.trial?.(recipe.id)
	const context: RecipeMenuContext = {
		recipeId: recipe.id,
		from: plan ? "plan" : "read",
		slotId: plan?.slotId,
		dishId: plan?.dishId,
		date: plan?.date,
		version: plan?.version,
		meal: plan?.meal,
		archived: recipe.archivedAt !== undefined,
		sourceUrl: recipe.source?.url ?? recipe.source?.embedUrl,
		...(trial ? { trial } : {}),
	}
	return context
}

/** The recipe on screen, for the + doors and the C key (Cook), at the stepper's servings. */
function usePublishRecipe(
	recipe: Recipe,
	plan: Props["plan"],
	state: ReturnType<typeof useReadState>,
	missing: number | undefined,
) {
	useScreenContext(
		SCREEN_KEY,
		"cook",
		{
			recipeId: recipe.id,
			title: recipe.title,
			...(plan ? { slotId: plan.slotId, ...(plan.dishId ? { dishId: plan.dishId } : {}) } : {}),
			missing: state.added ? 0 : (missing ?? 0),
			servings: state.servings,
		},
		{ untrusted: true },
	)
}

/** Add to collection opens the Library's picker, when the host carries it. */
const pickerOf = (recipe: Recipe, filing: Props["filing"]) => {
	const pick = filing?.pickCollections
	return pick ? { collections: () => pick({ id: recipe.id, title: recipe.title }) } : {}
}

/** The import's one note, while it is open; Archive leaves the page as the menu's row does. */
const importNote = (recipe: Recipe, leave?: () => void) =>
	recipe.importNotice ? (
		<ImportNotice
			recipeId={recipe.id}
			notice={recipe.importNotice}
			archived={recipe.archivedAt !== undefined}
			onLeave={leave}
		/>
	) : undefined

const remembered = (recipe: Recipe) =>
	recipe.timesMade > 0 || recipe.feedback.up + recipe.feedback.down > 0

export function ReadBody(props: Props) {
	const { recipe, desktop, plan } = props
	const [lens, pickLens] = useUnits()
	const state = useReadState(recipe.servings, props)
	const missing = useMissing(recipe, !plan && recipe.archivedAt === undefined)
	const history = useCookHistory(remembered(recipe) ? recipe.id : undefined)
	const actions = useReadActions({ recipe, plan, state, missing, onSwap: props.onSwap })
	usePublishRecipe(recipe, plan, state, missing)
	// The Library's picker lives in the host: it closes when this page leaves (hosts key the page by
	// its recipe, so another recipe is another page).
	const dismiss = props.filing?.dismiss
	useEffect(() => () => dismiss?.(), [dismiss])
	const parts: Parts = {
		model: actions.model,
		// The Library's picker (a sheet) rides with the menu that opens it.
		menu: (
			<>
				<RecipeMenu
					context={menuContext(recipe, plan, props.filing)}
					desktop={desktop}
					trigger={<MenuTrigger circle={!desktop} overPhoto={Boolean(recipe.imageUrl)} />}
					onOpen={{
						share: actions.share,
						...(actions.edit ? { edit: actions.edit } : {}),
						...pickerOf(recipe, props.filing),
					}}
					onLeave={props.onClose ?? props.back?.go}
				/>
				{props.filing?.picker}
			</>
		),
		header: (
			<ReadHeader
				recipe={recipe}
				now={props.now ?? realClock.now()}
				plan={plan?.subtitle ? { subtitle: plan.subtitle, reason: plan.reason } : undefined}
				stale={
					props.onRetry ? (
						<Button variant="ordinary" size="sm" onClick={props.onRetry}>
							Retry
						</Button>
					) : undefined
				}
				notice={importNote(recipe, props.onClose ?? props.back?.go)}
				archivedAction={
					recipe.archivedAt !== undefined && actions.restore ? (
						<Button variant="ordinary" size="sm" onClick={actions.restore}>
							Restore
						</Button>
					) : undefined
				}
				className="min-w-0 @min-[900px]/read:max-w-[480px]"
			/>
		),
		ingredients: (
			<Ingredients
				recipe={recipe}
				state={state}
				lens={lens}
				onPickLens={pickLens}
				desktop={desktop}
			/>
		),
		rest: (
			<>
				<Steps recipe={recipe} />
				<GoodToKnow tips={recipe.tips} />
				<Nutrition recipe={recipe} desktop={desktop} />
				{history.status === "ready" && remembered(recipe) ? (
					<History events={history.data} />
				) : null}
			</>
		),
	}
	return desktop ? (
		<DesktopLayout props={props} parts={parts} />
	) : (
		<PhoneLayout props={props} parts={parts} />
	)
}
