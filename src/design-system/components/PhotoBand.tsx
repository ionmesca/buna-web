// A whole still-life photo, edge to edge, for a moment: joining a household, a recipe saved. The
// tallest thing in it stands out over the photo's top edge (public/art/photo-bands, one file each).
// Every other state shows a StillLife. Its box is reserved, so the words never shift, and it fades in
// once it has loaded. A photo that can't load, or takes too long, leaves the fallback in its place.
// Decorative: hidden from assistive tech, the words say it.
import { type ReactNode, useEffect, useState } from "react"
import { cn } from "../cn"

const PHOTOS = {
	/** Someone set you a place: joining a household. */
	"table-for-four": { width: 1024, height: 888 },
	/** Grown and ready to pick from: a recipe saved. */
	"basil-in-leaf": { width: 1344, height: 828 },
} as const

export type PhotoBandName = keyof typeof PHOTOS

export interface PhotoBandProps {
	name: PhotoBandName
	/** Shown in its place when the photo can't load. */
	fallback?: ReactNode
	/** Set the width: the whole width of the page, card or sheet it stands in. */
	className?: string
}

/** How long the photo may take before the fallback shows. */
const PATIENCE_MS = 5000

export function PhotoBand({ name, fallback, className }: PhotoBandProps) {
	const { width, height } = PHOTOS[name]
	const [phase, setPhase] = useState<"loading" | "loaded" | "failed">("loading")
	useEffect(() => {
		const timer = setTimeout(
			() => setPhase((now) => (now === "loading" ? "failed" : now)),
			PATIENCE_MS,
		)
		return () => clearTimeout(timer)
	}, [])
	return (
		<div
			aria-hidden
			data-photo-band={name}
			// A short window cuts the foot of the photo, so the buttons below stay in view.
			className={cn(
				"grid aspect-(--band) w-full shrink-0 place-items-center overflow-hidden [@media(max-height:700px)]:aspect-(--band-short)",
				className,
			)}
			style={
				{
					"--band": `${width} / ${height}`,
					"--band-short": `${width} / ${Math.round(height * 0.75)}`,
				} as React.CSSProperties
			}
		>
			{phase === "failed" ? (
				fallback
			) : (
				<img
					src={`/art/photo-bands/${name}.webp`}
					alt=""
					width={width}
					height={height}
					draggable={false}
					onLoad={() => setPhase("loaded")}
					onError={() => setPhase("failed")}
					className={cn(
						"size-full select-none object-cover object-top transition-opacity duration-(--dur-color) ease-out",
						phase === "loaded" ? "opacity-100" : "opacity-0",
					)}
				/>
			)}
		</div>
	)
}
