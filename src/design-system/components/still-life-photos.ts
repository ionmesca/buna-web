// What every still life waits for: its photos. Nothing moves half loaded, and photos that fail or
// take too long leave the glyph. Each picture moves once, the first time it is shown after the app
// opens.
import { type RefObject, useEffect, useState } from "react"

/** How long the photos may take before the fallback shows. */
export const PATIENCE_MS = 5000

const seen = new Set<string>()

/** A picture on screen before the app drew anything (shell/last-screen.ts) has had its moment too. */
export const noteSeen = (name: string) => void seen.add(name)

/** Whether this picture has already had its moment, as things stood when it was mounted. */
export function useSeen(name: string, replay: boolean): boolean {
	const [was] = useState(() => !replay && seen.has(name))
	return was
}

/** `start` until every photo in `stage` is decoded, then `ready`, or `failed`. */
export function usePhotos(
	stage: RefObject<HTMLElement | null>,
	name: string,
	still: boolean,
): "start" | "ready" | "failed" {
	const [phase, setPhase] = useState<"start" | "ready" | "failed">(still ? "ready" : "start")
	useEffect(() => {
		const images = [...(stage.current?.querySelectorAll("img") ?? [])]
		let live = true
		let frame = 0
		const timer = setTimeout(
			() => setPhase((now) => (now === "start" ? "failed" : now)),
			PATIENCE_MS,
		)
		Promise.all(images.map((image) => image.decode())).then(
			() => {
				if (!live) return
				clearTimeout(timer)
				seen.add(name)
				// The next frame, so the starting place has been drawn and there is something to move from.
				frame = requestAnimationFrame(() => setPhase((now) => (now === "start" ? "ready" : now)))
			},
			() => live && setPhase("failed"),
		)
		return () => {
			live = false
			clearTimeout(timer)
			cancelAnimationFrame(frame)
		}
	}, [stage, name])
	return phase
}
