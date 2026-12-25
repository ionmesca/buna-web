// Read: the recipe as a place (native RecipeReadView over RecipeBody). One component for every
// frame: the phone gets the full-bleed hero, the floating bar and drawers; the desktop gets the
// sticky 48 px bar, anchored menus, and one or two columns from its own width (ReadColumns), so it
// reads the same as a page or as a pane beside a list. States: a seeded loading face from the row you tapped, failed, not found, archived.
import { useState } from "react"
import type { Loadable } from "@/backend"
import { useScreenContext } from "@/context"
import { useSkeletonGrace } from "@/design-system/components/Skeleton"
import { type Recipe, useRecipe } from "../data"
import { SCREEN_KEY } from "../screen"
import { useDesktop } from "./frame"
import { ReadBody } from "./ReadBody"
import { BackLink, CloseButton, Crumb, DesktopPage, PhonePage } from "./ReadChrome"
import { ReadColumns } from "./ReadColumns"
import { FramedHero, HeroWaiting, PhoneHero } from "./ReadHero"
import {
	HeaderSkeleton,
	IngredientsSkeleton,
	ReadFailed,
	ReadNotFound,
	StepsSkeleton,
} from "./ReadStates"
import type { ReadPageProps } from "./read-page-props"

/** While the recipe loads, the row it was opened from already names it, so C (Cook) and the + doors
 *  act on it rather than on nothing; the loaded page then publishes the whole record. */
function SeedOnScreen({ recipeId, title, plan, servings }: SeedOnScreenProps) {
	const value: Record<string, string | number> = { recipeId, title, missing: 0 }
	if (plan) value.slotId = plan.slotId
	if (plan?.dishId) value.dishId = plan.dishId
	if (servings !== undefined) value.servings = servings
	useScreenContext(SCREEN_KEY, "cook", value, { untrusted: true })
	return null
}

type SeedOnScreenProps = { recipeId: string; title: string } & Pick<
	ReadPageProps,
	"plan" | "servings"
>

export function ReadPage(props: ReadPageProps) {
	const loaded = useRecipe(props.recipe)
	const desktop = useDesktop()
	// The last recipe this page showed: a later read error, and the retry's reload after it, keep
	// it (and the gathered rows and servings) on screen instead of emptying the page (native too).
	const [shown, setShown] = useState<{ key: string; recipe: Recipe }>()
	if (loaded.status === "ready" && loaded.data && shown?.recipe !== loaded.data)
		setShown({ key: props.recipe, recipe: loaded.data })
	if (loaded.status === "ready" && loaded.data)
		return <ReadBody {...props} recipe={loaded.data} desktop={desktop} />
	if (loaded.status !== "ready" && shown?.key === props.recipe) {
		const retry = loaded.status === "error" ? loaded.retry : undefined
		return <ReadBody {...props} recipe={shown.recipe} desktop={desktop} onRetry={retry} />
	}
	return <Waiting {...props} loaded={loaded} desktop={desktop} />
}

type WaitingProps = ReadPageProps & { loaded: Loadable<Recipe | null>; desktop: boolean }

/** Before a recipe, or instead of one. Every part that loads stands where the loaded one will. */
function Waiting({ loaded, desktop, ...props }: WaitingProps) {
	const loading = loaded.status === "loading"
	const late = useSkeletonGrace(loading)
	const seed = loading ? props.seed : undefined
	const picture = props.seed
	const header = seed ? (
		<div>
			<h1 className="text-display text-balance wrap-break-word text-label-primary">{seed.title}</h1>
			{seed.recipeId ? (
				<SeedOnScreen
					recipeId={seed.recipeId}
					title={seed.title}
					plan={props.plan}
					servings={props.servings}
				/>
			) : null}
		</div>
	) : late ? (
		<HeaderSkeleton />
	) : null
	const ingredients = late ? <IngredientsSkeleton /> : null
	const steps = late ? <StepsSkeleton /> : null
	const instead = loading ? null : loaded.status === "error" ? (
		<ReadFailed onRetry={loaded.retry} />
	) : (
		<ReadNotFound back={props.back} />
	)
	if (!desktop)
		return (
			<PhonePage
				busy={loading}
				hero={
					picture ? (
						<PhoneHero title={picture.title} imageUrl={picture.imageUrl} />
					) : loading ? (
						<HeroWaiting phone late={late} />
					) : (
						<div className="h-[calc(env(safe-area-inset-top)+64px)]" />
					)
				}
				back={
					props.back ? (
						<BackLink circle overPhoto={Boolean(picture?.imageUrl)} back={props.back} />
					) : undefined
				}
			>
				{header}
				{ingredients}
				{steps}
				{instead}
			</PhonePage>
		)
	const pane = props.layout === "pane"
	return (
		<DesktopPage
			busy={loading}
			leading={<Crumb back={props.back} title={props.seed?.title} />}
			trailing={pane && props.onClose ? <CloseButton onClick={props.onClose} /> : null}
		>
			{instead ?? (
				<ReadColumns
					pane={pane}
					hero={
						picture ? (
							<FramedHero title={picture.title} imageUrl={picture.imageUrl} />
						) : (
							<HeroWaiting late={late} />
						)
					}
					header={header}
					ingredients={ingredients}
				>
					{steps}
				</ReadColumns>
			)}
		</DesktopPage>
	)
}
