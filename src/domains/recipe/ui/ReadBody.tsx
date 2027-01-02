// A loaded Read page (native RecipeBody inside RecipeReadView): the picture, header, ingredients,
// steps, good to know and how often it was cooked, one under another on every frame (decision
// 2026-12-26-one-recipe-page), with the bar and the menu. Publishes the recipe on screen, so the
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
import { Cooked } from "./Cooked"
import { ImportNotice } from "./ImportNotice"
import { Ingredients } from "./Ingredients"
import { MacroBar } from "./MacroBar"
import { type BarModel, PhoneReadBar } from "./ReadBar"
import { BackLink, CloseButton, Crumb, DesktopPage, MenuTrigger, PhonePage } from "./ReadChrome"
import { ReadHeader } from "./ReadHeader"
import { FramedHero, isPhoto, PhoneHero } from "./ReadHero"
import { RecipeMenu } from "./RecipeMenu"
import { useReadActions } from "./read-actions"
import type { ReadPageProps } from "./read-page-props"
import { useReadState } from "./read-state"
import { GoodToKnow, Steps } from "./Steps"
import { YoullNeed } from "./YoullNeed"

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
	body: ReactNode
	menu: ReactNode
	model: BarModel
}

function PhoneLayout({ props, parts }: { props: Props; parts: Parts }) {
	const { recipe } = props
	return (
		<PhonePage
			hero={<PhoneHero of={recipe} />}
			back={
				props.back ? <BackLink circle overPhoto={isPhoto(recipe)} back={props.back} /> : undefined
			}
			menu={parts.menu}
			bar={<PhoneReadBar model={parts.model} />}
		>
			{parts.body}
		</PhonePage>
	)
}

function DesktopLayout({ props, parts }: { props: Props; parts: Parts }) {
	const { recipe } = props
	const pane = props.layout === "pane"
	return (
		<DesktopPage
			name={recipe.title}
			model={parts.model}
			menu={parts.menu}
			leading={<Crumb back={props.back} title={recipe.title} />}
			trailing={pane && props.onClose ? <CloseButton onClick={props.onClose} /> : null}
		>
			<FramedHero of={recipe} />
			{parts.body}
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
					title={recipe.title}
					trigger={<MenuTrigger circle={!desktop} overPhoto={isPhoto(recipe)} />}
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
		body: (
			<>
				<ReadHeader
					recipe={recipe}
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
				/>
				<YoullNeed tools={recipe.tools} lens={lens} />
				{recipe.ingredients.length > 0 ? (
					<Ingredients recipe={recipe} state={state} lens={lens} onPickLens={pickLens} />
				) : (
					<MacroBar nutrition={recipe.nutrition} />
				)}
				<Steps recipe={recipe} lens={lens} scale={state.scale} />
				<GoodToKnow tips={recipe.tips} lens={lens} />
				<Cooked
					recipe={recipe}
					events={history.status === "ready" ? history.data : []}
					now={props.now ?? realClock.now()}
				/>
			</>
		),
	}
	return desktop ? (
		<DesktopLayout props={props} parts={parts} />
	) : (
		<PhoneLayout props={props} parts={parts} />
	)
}
