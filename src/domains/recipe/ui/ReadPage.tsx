// Read: the recipe as a place (native RecipeReadView over RecipeBody). One component for every
// frame: the phone gets the full-bleed hero, the floating bar and drawers; the desktop gets the
// sticky 48 px bar, the framed picture beside the title and anchored menus, and lays itself out
// from its own width (<560 / 560 to 899 / 900 and up), so it reads the same as a page or as a pane
// beside a list. States: a seeded loading face from the row you tapped, failed, not found, archived.
import type { ReactNode } from "react"
import { useSkeletonGrace } from "@/design-system/components/Skeleton"
import { useRecipe } from "../data"
import { useDesktop } from "./frame"
import { ReadBody } from "./ReadBody"
import { BackButton, CloseButton, DesktopPage, PhonePage } from "./ReadChrome"
import { PhoneHero } from "./ReadHero"
import { ReadFailed, ReadNotFound, ReadSkeleton } from "./ReadStates"
import type { ReadPageProps } from "./read-page-props"

export function ReadPage(props: ReadPageProps) {
	const loaded = useRecipe(props.recipe)
	const desktop = useDesktop()
	const late = useSkeletonGrace(loaded.status === "loading")
	if (loaded.status === "ready" && loaded.data)
		return <ReadBody {...props} recipe={loaded.data} desktop={desktop} />
	const loading = loaded.status === "loading"
	let body: ReactNode = null
	if (loading) body = late ? <ReadSkeleton titled={Boolean(props.seed)} /> : null
	else if (loaded.status === "error") body = <ReadFailed onRetry={loaded.retry} />
	else body = <ReadNotFound onBack={props.onBack} backLabel={props.backLabel} />
	const title =
		props.seed && loading ? (
			<h1 className="mb-xxl text-title text-label-primary">{props.seed.title}</h1>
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
					props.onBack ? (
						<BackButton
							circle
							overPhoto={Boolean(props.seed?.imageUrl)}
							label={props.backLabel}
							onClick={props.onBack}
						/>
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
			leading={
				props.onBack && props.layout !== "pane" ? (
					<BackButton label={props.backLabel} onClick={props.onBack} />
				) : null
			}
			trailing={
				props.layout === "pane" && props.onClose ? <CloseButton onClick={props.onClose} /> : null
			}
		>
			{title}
			{body}
		</DesktopPage>
	)
}
