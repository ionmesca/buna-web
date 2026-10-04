// The dish's face on the Read page: the photo, or the Plate Studio plate its title earns (native
// PlatePlaceholder; never a logo). On the phone it is the full-bleed hero that melts into the page
// (title on cream, never over the food); on the desktop it is the framed picture beside the title.
import { useState } from "react"
import { cn } from "@/design-system/cn"
import { FadeImage, ImageFrame, PlateArt } from "@/design-system/components/DishPlate"

function Picture({ title, imageUrl, small }: { title: string; imageUrl?: string; small: boolean }) {
	const [failed, setFailed] = useState<string>()
	if (imageUrl && failed !== imageUrl)
		return <FadeImage key={imageUrl} src={imageUrl} alt="" onError={() => setFailed(imageUrl)} />
	return <PlateArt dish={title} small={small} />
}

/** Phone: 280 px, full width, a cream dissolve at the foot and a light scrim under the status bar. */
export function PhoneHero({ title, imageUrl }: { title: string; imageUrl?: string }) {
	return (
		<div aria-hidden className="relative h-[280px] w-full overflow-hidden bg-muted">
			<Picture title={title} imageUrl={imageUrl} small={false} />
			<div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-linear-to-b from-transparent to-background" />
			{imageUrl ? (
				<div className="pointer-events-none absolute inset-x-0 top-0 h-[76px] bg-linear-to-b from-scrim-photo to-transparent" />
			) : null}
		</div>
	)
}

/** Desktop: the picture beside the title; 160 by 120 in a pane, 3:2 up to 420 wide on a page. */
export function FramedHero(props: { title: string; imageUrl?: string; className?: string }) {
	return (
		<ImageFrame
			className={cn(
				"h-[120px] w-[160px] rounded-card @min-[900px]/read:aspect-3/2 @min-[900px]/read:h-auto @min-[900px]/read:w-full @min-[900px]/read:max-w-[420px]",
				props.className,
			)}
		>
			<Picture title={props.title} imageUrl={props.imageUrl} small={false} />
		</ImageFrame>
	)
}
