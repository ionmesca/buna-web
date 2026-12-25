// A recipe's photo coming in where its kernel was heating: the kernel stays until the photo is here,
// then it pops, and the photo opens out of the popcorn. Only for a photo that arrives while someone
// watches; one that was there already is a FadeImage, and so is one that takes too long to wait for.
// Reduced motion: the photo is just there.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import { POP_OPENS, POPPING } from "../art/import-scenes"
import { useReducedMotion } from "../motion"
import { ActedScene } from "./ActedScene"
import { FadeImage } from "./FadeImage"
import { StillLife } from "./StillLife"
import { PATIENCE_MS } from "./still-life-photos"
import { usePlay } from "./use-play"

export interface PoppedPhotoProps {
	src: string
	alt: string
	/** Buna is still reading the import: its kernel trembles until the photo is here. */
	heating?: boolean
	onError?: () => void
}

/** Covers its frame, as FadeImage does. Remount (key) it to change the source. */
export function PoppedPhoto({ src, alt, heating = true, onError }: PoppedPhotoProps) {
	const [phase, setPhase] = useState<"waiting" | "here" | "late">("waiting")
	const failed = useRef(onError)
	useLayoutEffect(() => {
		failed.current = onError
	})
	useEffect(() => {
		const photo = new Image()
		let live = true
		const late = setTimeout(
			() => setPhase((now) => (now === "waiting" ? "late" : now)),
			PATIENCE_MS,
		)
		// A photo too big to decode ahead of time can still be shown.
		const open = () => live && setPhase((now) => (now === "waiting" ? "here" : now))
		photo.onload = () => void photo.decode().then(open, open)
		photo.onerror = () => {
			clearTimeout(late)
			failed.current?.()
		}
		photo.src = src
		return () => {
			live = false
			clearTimeout(late)
			photo.onload = null
			photo.onerror = null
		}
	}, [src])
	if (phase === "late") return <FadeImage src={src} alt={alt} onError={onError} />
	if (phase === "here") return <Opening src={src} alt={alt} onError={onError} />
	return (
		<span className="absolute inset-0 grid place-items-center bg-surface">
			<StillLife name="heatingKernel" working={heating} className="w-full" />
		</span>
	)
}

function Opening({ src, alt, onError }: Omit<PoppedPhotoProps, "heating">) {
	const moves = !useReducedMotion()
	const stage = useRef<HTMLDivElement>(null)
	const photo = useRef<HTMLSpanElement>(null)
	const open = useCallback(() => {
		const opening = photo.current?.animate(
			{ clipPath: ["circle(0% at 50% 56%)", "circle(85% at 50% 56%)"] },
			{
				delay: POP_OPENS.after * 1000,
				duration: POP_OPENS.takes * 1000,
				easing: "ease-out",
				fill: "backwards",
			},
		)
		return opening ? [opening] : []
	}, [])
	usePlay(open, moves)
	return (
		<span className="absolute inset-0 grid place-items-center bg-surface">
			<span ref={photo} className="absolute inset-0">
				<FadeImage src={src} alt={alt} waiting={null} onError={onError} />
			</span>
			{moves ? <ActedScene scene={POPPING} stage={stage} ready playing className="w-full" /> : null}
		</span>
	)
}
