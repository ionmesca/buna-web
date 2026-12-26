// A whole still-life photo, edge to edge, for a moment: a recipe saved. The
// tallest thing in it stands out over the photo's top edge (public/art/photo-bands, one file each).
// Every other state shows a StillLife. Its box is reserved, so the words never shift, and it fades in
// once it has loaded. A photo that can't load, or takes too long, leaves the fallback in its place.
// Decorative: hidden from assistive tech, the words say it.
import { type ReactNode, useEffect, useState } from "react"
import { cn } from "../cn"

const PHOTOS = {
	/** Grown and ready to pick from: a recipe saved. */
	"basil-in-leaf": { width: 1290, height: 795 },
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
	const src = `/art/photo-bands/${name}.webp`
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
			// At most half the window's height: past that the photo loses its foot, never its top. A
			// phone on its side has no room for it at all.
			className={cn(
				"grid max-h-[50svh] w-full shrink-0 place-items-center overflow-hidden [@media(max-height:480px)]:hidden",
				className,
			)}
			style={{ aspectRatio: `${width} / ${height}` }}
		>
			{phase === "failed" ? (
				fallback
			) : (
				<div
					className={cn(
						"relative size-full transition-opacity duration-(--dur-color) ease-out",
						phase === "loaded" ? "opacity-100" : "opacity-0",
					)}
				>
					{/* Asked for the way a mask is, so both share one request: it never shows undimmed first. */}
					<img
						crossOrigin="anonymous"
						src={src}
						alt=""
						width={width}
						height={height}
						draggable={false}
						onLoad={() => setPhase("loaded")}
						onError={() => setPhase("failed")}
						className="size-full select-none object-cover object-top"
					/>
					{/* Cream is bright in dark, so it dims there like every pale picture, in the photo's own
					    outline: the page beside what stands out over the top stays as it is. */}
					<span
						className="absolute inset-0 bg-picture-dim mix-blend-multiply mask-cover mask-top mask-no-repeat"
						style={{ maskImage: `url(${src})` }}
					/>
				</div>
			)}
		</div>
	)
}
