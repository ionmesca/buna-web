// A loaded Read page (native RecipeBody inside RecipeReadView): header, ingredients, steps, good to
// know, nutrition and history, with the bar and the menu. Publishes the recipe on screen, so the
// "+" doors and the C key (Cook) act on it.
import type { ReactNode } from "react"
import { realClock } from "@/backend"
import { useScreenContext } from "@/context"
import { Button } from "@/design-system/primitives/button"
import { useUnits } from "@/domains/measure"
import { type Recipe, useCookHistory, usePantryEntries } from "../data"
import type { RecipeMenuContext } from "../menu"
import { missingIngredients } from "../rules"
import { SCREEN_KEY } from "../screen"
import { History, Nutrition } from "./Extras"
import { Ingredients } from "./Ingredients"
import { type BarModel, PhoneReadBar } from "./ReadBar"
import { BackButton, CloseButton, DesktopPage, MenuTrigger, PhonePage } from "./ReadChrome"
import { ReadHeader } from "./ReadHeader"
import { FramedHero, PhoneHero } from "./ReadHero"
import { RecipeMenu } from "./RecipeMenu"
import { useReadActions } from "./read-actions"
import type { ReadPageProps } from "./read-page-props"
import { useReadState } from "./read-state"
import { GoodToKnow, Steps } from "./Steps"

type Props = Omit<ReadPageProps, "recipe"> & { recipe: Recipe; desktop: boolean }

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
				props.onBack ? (
					<BackButton
						circle
						overPhoto={Boolean(recipe.imageUrl)}
						label={props.backLabel}
						onClick={props.onBack}
					/>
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
			leading={
				pane ? (
					<span className="truncate text-subtitle-strong text-label-primary">{recipe.title}</span>
				) : props.onBack ? (
					<BackButton label={props.backLabel} onClick={props.onBack} />
				) : null
			}
			trailing={pane && props.onClose ? <CloseButton onClick={props.onClose} /> : null}
		>
			<div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-5 @min-[900px]/read:grid-cols-[minmax(0,1fr)_42%] @min-[900px]/read:gap-x-10">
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

function menuContext(recipe: Recipe, plan: Props["plan"]): RecipeMenuContext {
	return {
		recipeId: recipe.id,
		from: plan ? "plan" : "read",
		slotId: plan?.slotId,
		dishId: plan?.dishId,
		meal: plan?.meal,
		archived: recipe.archivedAt !== undefined,
		sourceUrl: recipe.source?.url ?? recipe.source?.embedUrl,
	}
}

const remembered = (recipe: Recipe) =>
	recipe.timesMade > 0 || recipe.feedback.up + recipe.feedback.down > 0

export function ReadBody(props: Props) {
	const { recipe, desktop, plan } = props
	const [lens, pickLens] = useUnits()
	const state = useReadState(recipe.servings, props)
	const missing = useMissing(recipe, !plan && recipe.archivedAt === undefined)
	const history = useCookHistory(remembered(recipe) ? recipe.id : undefined)
	const actions = useReadActions({ recipe, plan, state, missing })
	useScreenContext(
		SCREEN_KEY,
		"cook",
		{
			recipeId: recipe.id,
			title: recipe.title,
			...(plan ? { slotId: plan.slotId, ...(plan.dishId ? { dishId: plan.dishId } : {}) } : {}),
			missing: state.added ? 0 : (missing ?? 0),
		},
		{ untrusted: true },
	)
	const parts: Parts = {
		model: actions.model,
		menu: (
			<RecipeMenu
				context={menuContext(recipe, plan)}
				desktop={desktop}
				trigger={<MenuTrigger circle={!desktop} overPhoto={Boolean(recipe.imageUrl)} />}
				onOpen={{
					...(props.onAddToPlan ? { "add-to-plan": props.onAddToPlan } : {}),
					share: actions.share,
				}}
				onLeave={props.onClose ?? props.onBack}
				removeCopy={plan?.removeCopy}
			/>
		),
		header: (
			<ReadHeader
				recipe={recipe}
				now={props.now ?? realClock.now()}
				plan={plan ? { subtitle: plan.subtitle, reason: plan.reason } : undefined}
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
