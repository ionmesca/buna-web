// The picture of a dish or of a kind of food: its cut-out, else its photo, else none. One that doesn't load
// makes room for the next.
import { useState } from "react"

export interface Pictured {
	cutoutUrl?: string | null
	/** A photo, where there is no cut-out. */
	imageUrl?: string | null
}

export function usePicture({ cutoutUrl, imageUrl }: Pictured) {
	const [broken, setBroken] = useState<readonly string[]>([])
	const src = [cutoutUrl, imageUrl].find((each) => each && !broken.includes(each))
	if (!src) return null
	return { src, isCutout: src === cutoutUrl, onError: () => setBroken([...broken, src]) }
}
