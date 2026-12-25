// A whole still-life photo, edge to edge, for a moment: joining a household, a recipe saved. The
// tallest thing in it stands out over the photo's top edge (public/art/photo-bands, one file each).
// Every other state shows a StillLife. Its box is reserved, so the words never shift, and it fades in
// once it has loaded. On a card (`standsOut`) the photo takes the card's top corners, what rises above
// it stands out over the card's top edge, and that top settles into place once the photo is in. A photo that can't load, or takes too long, leaves the fallback in its place.
// Decorative: hidden from assistive tech, the words say it.
import { type ReactNode, useEffect, useState } from "react"
import { cn } from "../cn"
import { useReducedMotion } from "../motion"

/** Each file's size, and `rise`: how many of its rows, from the top, are the object alone. */
const PHOTOS = {
	/** Someone set you a place: joining a household. */
	"table-for-four": { width: 1024, height: 888, rise: 274 },
	/** Grown and ready to pick from: a recipe saved. */
	"basil-in-leaf": { width: 1344, height: 828, rise: 156 },
	/** A cloud, piled high: the household just got Cloud Plus. */
	pavlova: { width: 1152, height: 734, rise: 158 },
} as const

export type PhotoBandName = keyof typeof PHOTOS

export interface PhotoBandProps {
	name: PhotoBandName
	/** Shown in its place when the photo can't load. */
	fallback?: ReactNode
	/** On a card: the photo's top meets the card's top edge, and the object stands out above it. */
	standsOut?: boolean
	/** Set the width: the whole width of the page, card or sheet it stands in. */
	className?: string
}

/** How far a standing-out photo reaches above its card, as a share of the card's width (a margin). */
export function photoRise(name: PhotoBandName): string {
	const { width, rise } = PHOTOS[name]
	return `${(rise / width) * 100}%`
}

/** How long the photo may take before the fallback shows. */
const PATIENCE_MS = 5000

export function PhotoBand({ name, fallback, standsOut = false, className }: PhotoBandProps) {
	const { width, height, rise } = PHOTOS[name]
	const moves = !useReducedMotion()
	const [phase, setPhase] = useState<"loading" | "loaded" | "failed">("loading")
	useEffect(() => {
		const timer = setTimeout(
			() => setPhase((now) => (now === "loading" ? "failed" : now)),
			PATIENCE_MS,
		)
		return () => clearTimeout(timer)
	}, [])
	const src = `/art/photo-bands/${name}.webp`
	return (
		<div
			aria-hidden
			data-photo-band={name}
			// At most half the window's height: past that the photo loses its foot, never its top. A
			// phone on its side has no room for it at all.
			className={cn(
				"grid w-full shrink-0 place-items-center overflow-hidden [@media(max-height:480px)]:hidden",
				// On a card the two layers have to line up, so the photo is never cut short there.
				!standsOut && "max-h-[50svh]",
				className,
			)}
			style={{
				aspectRatio: `${width} / ${height}`,
				marginTop: standsOut ? `-${photoRise(name)}` : undefined,
			}}
		>
			{phase === "failed" ? (
				fallback
			) : standsOut ? (
				<Standing
					src={src}
					cut={(rise / height) * 100}
					loaded={phase === "loaded"}
					moves={moves}
					onLoad={() => setPhase("loaded")}
					onError={() => setPhase("failed")}
				/>
			) : (
				<img
					src={src}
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

interface StandingProps {
	src: string
	/** Where the photo starts under the object, as a share of the file's height. */
	cut: number
	loaded: boolean
	moves: boolean
	onLoad: () => void
	onError: () => void
}

/** The object's layer: down past the photo's top, so the two layers overlap and leave no seam, but
 * short of it within the card's rounded corners, where the photo isn't drawn. */
function objectClip(cut: number): string {
	const [above, below] = [`${cut - 1}%`, `${cut + 1}%`]
	const r = "var(--radius-card)"
	return `polygon(0 0, 100% 0, 100% ${above}, calc(100% - ${r}) ${above}, calc(100% - ${r}) ${below}, ${r} ${below}, ${r} ${above}, 0 ${above})`
}

/** The file drawn twice: the photo with the card's top corners, then the object above it. Both rise
 * a few pixels into place together (apart, the overlap would show as a line). */
function Standing({ src, cut, loaded, moves, onLoad, onError }: StandingProps) {
	const layer = "absolute inset-0 size-full select-none object-cover"
	const fade = (delay: number) => `opacity var(--dur-color) ease-out ${delay}ms`
	return (
		<div
			className="relative size-full"
			style={{
				translate: loaded || !moves ? "0 0" : "0 14px",
				transition: moves ? "translate 620ms var(--ease-enter)" : undefined,
			}}
		>
			<img
				src={src}
				alt=""
				draggable={false}
				onLoad={onLoad}
				onError={onError}
				className={layer}
				style={{
					clipPath: `inset(${cut}% 0 0 round var(--radius-card) var(--radius-card) 0 0)`,
					opacity: loaded ? 1 : 0,
					transition: fade(0),
				}}
			/>
			<img
				src={src}
				alt=""
				draggable={false}
				className={layer}
				style={{
					clipPath: objectClip(cut),
					opacity: loaded ? 1 : 0,
					transition: fade(moves ? 120 : 0),
				}}
			/>
		</div>
	)
}
