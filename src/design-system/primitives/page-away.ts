// The page behind an open sheet: out of a screen reader's reach, and still under a finger. UI SDK's own
// way (`modal: true`) makes the page `inert`, and the browser then restyles every element in it, once
// on the way in and again on the way out: a second of a slow phone's time in a long Library. The
// sheet's own ground already takes every press and its focus stays inside, so what is left is said
// with one attribute.
import { useEffect } from "react"
import { afterPaint } from "@/lib/after-paint"
import { isDesktopFrame } from "../frame"

/** Who has put each layer away; it is back when the last one lets go. */
const holds = new Map<Element, number>()

const layersOver = (body: HTMLElement) =>
	[...body.children].filter(
		(layer) =>
			layer.id === "root" || layer.matches("[data-over]") || layer.querySelector("[data-over]"),
	)

/** Puts away the page and any sheet under the one that has just opened. */
function putAway(): () => void {
	const under = layersOver(document.body)
		.slice(0, -1)
		.filter((layer) => !layer.contains(document.activeElement))
	for (const layer of under) {
		holds.set(layer, (holds.get(layer) ?? 0) + 1)
		layer.setAttribute("aria-hidden", "true")
	}
	const page = document.documentElement
	// On the desktop the page never scrolls, only what is in it.
	const scrolls = under.length > 0 && !isDesktopFrame() && !page.style.overflow
	if (scrolls) page.style.overflow = "hidden"
	return () => {
		if (scrolls) page.style.overflow = ""
		for (const layer of under) {
			const left = (holds.get(layer) ?? 1) - 1
			if (left > 0) holds.set(layer, left)
			else {
				holds.delete(layer)
				layer.removeAttribute("aria-hidden")
			}
		}
	}
}

/** For a sheet that marks its content `data-over`: the page is away for as long as it is `open`. */
export function usePageAway(open: boolean) {
	useEffect(() => {
		if (!open) return
		let back: (() => void) | undefined
		// Once the sheet is on screen, and has the focus: a layer cannot be put away around it.
		const cancel = afterPaint(() => {
			back = putAway()
		})
		return () => {
			cancel()
			back?.()
		}
	}, [open])
}
