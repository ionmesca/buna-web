// Read: the recipe as a place (native RecipeReadView over RecipeBody). One component for every
// frame: the phone gets the full-bleed hero, the floating bar and drawers; the desktop gets the
// sticky 48 px bar, the framed picture beside the title and anchored menus, and lays itself out
// from its own width (<560 / 560 to 899 / 900 and up), so it reads the same as a page or as a pane
// beside a list. States: a seeded loading face from the row you tapped, failed, not found, archived.
import { type ReactNode, useState } from "react"
import { useScreenContext } from "@/context"
import { useSkeletonGrace } from "@/design-system/components/Skeleton"
import { type Recipe, useRecipe } from "../data"
import { SCREEN_KEY } from "../screen"
import { useDesktop } from "./frame"
import { ReadBody } from "./ReadBody"
import { BackLink, CloseButton, Crumb, DesktopPage, PhonePage } from "./ReadChrome"
import { PhoneHero } from "./ReadHero"
import { ReadFailed, ReadNotFound, ReadSkeleton } from "./ReadStates"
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
	const late = useSkeletonGrace(loaded.status === "loading")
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
	const loading = loaded.status === "loading"
	let body: ReactNode = null
	if (loading) body = late ? <ReadSkeleton titled={Boolean(props.seed)} /> : null
	else if (loaded.status === "error") body = <ReadFailed onRetry={loaded.retry} />
	else body = <ReadNotFound back={props.back} />
	const seed = loading ? props.seed : undefined
	const title = seed ? (
		<>
			<h1 className="mb-xxl text-display text-balance text-label-primary">{seed.title}</h1>
			{seed.recipeId ? (
				<SeedOnScreen
					recipeId={seed.recipeId}
					title={seed.title}
					plan={props.plan}
					servings={props.servings}
				/>
			) : null}
		</>
	) : null
	if (!desktop)
		return (
			<PhonePage
				busy={loading}
				hero={
					props.seed ? (
						<PhoneHero title={props.seed.title} imageUrl={props.seed.imageUrl} />
					) : (
						<div className="h-[calc(env(safe-area-inset-top)+64px)]" />
					)
				}
				back={
					props.back ? (
						<BackLink circle overPhoto={Boolean(props.seed?.imageUrl)} back={props.back} />
					) : undefined
				}
			>
				{title}
				{body}
			</PhonePage>
		)
	return (
		<DesktopPage
			busy={loading}
			leading={<Crumb back={props.back} title={props.seed?.title} />}
			trailing={
				props.layout === "pane" && props.onClose ? <CloseButton onClick={props.onClose} /> : null
			}
		>
			{title}
			{body}
		</DesktopPage>
	)
}
