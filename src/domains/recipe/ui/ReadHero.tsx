// The dish's face on the Read page: the photo, or the Plate Studio plate its title earns (native
// PlatePlaceholder; never a logo). On the phone it is the full-bleed hero that melts into the page
// (title on cream, never over the food); on the desktop it is the framed picture over the steps.
// Both keep one size with a photo, without one and while either loads, so nothing under them moves.
import { useState } from "react"
import { cn } from "@/design-system/cn"
import { PlateArt } from "@/design-system/components/DishPlate"
import { FadeImage, ImageFrame } from "@/design-system/components/FadeImage"
import { SkeletonBlock } from "@/design-system/components/Skeleton"
import type { Recipe } from "../data"

/** What the hero shows of a recipe, or of the row it was opened from. */
type Face = Pick<Recipe, "title" | "imageUrl" | "drawn">

/** Over a photo the page's chrome wears its scrim; a picture drawn on cream needs none. */
export const isPhoto = (of?: Face) => Boolean(of?.imageUrl && !of.drawn)

function Picture({ title, imageUrl, drawn }: Face) {
	const [failed, setFailed] = useState<string>()
	if (imageUrl && failed !== imageUrl)
		return (
			<FadeImage
				key={imageUrl}
				src={imageUrl}
				alt=""
				pale={drawn}
				onError={() => setFailed(imageUrl)}
			/>
		)
	return <PlateArt dish={title} small={false} />
}

/** Phone: 280 px, full width, a cream dissolve at the foot and a light scrim under the status bar. */
export function PhoneHero({ of }: { of: Face }) {
	return (
		<div aria-hidden className="relative h-[280px] w-full overflow-hidden bg-muted">
			<Picture {...of} />
			<div className="edge-fade-bottom absolute inset-x-0 bottom-0 h-24" />
			{isPhoto(of) ? (
				<div className="pointer-events-none absolute inset-x-0 top-0 h-[76px] bg-linear-to-b from-scrim-photo to-transparent" />
			) : null}
		</div>
	)
}

/** 3:2, and never so tall that the steps start below the first screen. */
const FRAME = "aspect-3/2 max-h-[280px] w-full rounded-card @min-[740px]/read:max-h-80"

/** Desktop: the framed picture, as wide as its column. A drawn picture stands on a table at its foot,
 *  so a frame wider than the picture trims it at the top first. */
export function FramedHero({ of }: { of: Face }) {
	return (
		<ImageFrame className={cn(FRAME, of.drawn && "[&_img]:object-[50%_80%]")}>
			<Picture {...of} />
		</ImageFrame>
	)
}

/** The picture's place while nothing yet says which dish it is: empty through the grace, then the
 *  loading sheen. */
export function HeroWaiting({ late, phone }: { late: boolean; phone?: boolean }) {
	const size = phone ? "h-[280px] w-full rounded-none" : FRAME
	return late ? <SkeletonBlock className={size} /> : <div aria-hidden className={cn(size)} />
}
