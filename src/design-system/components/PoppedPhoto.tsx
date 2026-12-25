// A recipe's photo coming in where its kernel was heating: the kernel stays until the photo is here,
// then it pops, and the photo opens out of the popcorn. Only for a photo that arrives while someone
// watches; one that was there already is a FadeImage. Reduced motion: the photo is just there.
import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { POP_OPENS, POPPING } from "../art/import-scenes"
import { stillLifeSrc } from "../art/still-lifes"
import { useReducedMotion } from "../motion"
import { ActedScene } from "./ActedScene"
import { FadeImage } from "./FadeImage"
import { StillLife } from "./StillLife"

export interface PoppedPhotoProps {
	src: string
	alt: string
	onError?: () => void
}

/** Covers its frame, as FadeImage does. Remount (key) it to change the source. */
export function PoppedPhoto({ src, alt, onError }: PoppedPhotoProps) {
	const [here, setHere] = useState(false)
	const failed = useRef(onError)
	useLayoutEffect(() => {
		failed.current = onError
	})
	useEffect(() => {
		let live = true
		const load = (from: string) => Object.assign(new Image(), { src: from }).decode()
		// Without its popcorn the photo still opens.
		const popcorn = load(stillLifeSrc("popcorn")).catch(() => {})
		Promise.all([load(src), popcorn]).then(
			() => live && setHere(true),
			() => live && failed.current?.(),
		)
		return () => {
			live = false
		}
	}, [src])
	if (here) return <Opening src={src} alt={alt} onError={onError} />
	return (
		<span className="absolute inset-0 grid place-items-center bg-surface">
			<StillLife name="heatingKernel" className="w-full" />
		</span>
	)
}

function Opening({ src, alt, onError }: PoppedPhotoProps) {
	const moves = !useReducedMotion()
	const stage = useRef<HTMLDivElement>(null)
	const photo = useRef<HTMLDivElement>(null)
	useLayoutEffect(() => {
		if (!moves) return
		const opening = photo.current?.animate(
			{ clipPath: ["circle(0% at 50% 56%)", "circle(85% at 50% 56%)"] },
			{
				delay: POP_OPENS.after * 1000,
				duration: POP_OPENS.takes * 1000,
				easing: "ease-out",
				fill: "backwards",
			},
		)
		return () => opening?.cancel()
	}, [moves])
	return (
		<span className="absolute inset-0 grid place-items-center bg-surface">
			<span ref={photo} className="absolute inset-0">
				<FadeImage src={src} alt={alt} waiting={null} onError={onError} />
			</span>
			{moves ? <ActedScene scene={POPPING} stage={stage} ready playing className="w-full" /> : null}
		</span>
	)
}
