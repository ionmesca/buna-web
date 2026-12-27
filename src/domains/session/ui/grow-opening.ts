// The way in: when the app is ready, the opening of the b grows over the page that has just been
// drawn, until it holds the whole screen. Outside React, because the splash that asks for it is gone
// by then. Once per visit, and only for opening the app: not when a page inside it was slow, not over
// the picture of the last screen, which is there to be taken over unseen, and never with reduced motion
// or in a hidden tab.
import { BUNA_B, BUNA_BELLY } from "@/design-system/art/buna-mark.art"
import { prefersReducedMotion } from "@/design-system/motion"

const GROW_MS = 520
let grown = false

export function growOpening(b: HTMLElement) {
	if (grown || prefersReducedMotion() || document.hidden) return
	if (b.closest("[data-shell]") || document.getElementById("last-screen")) {
		grown = true
		return
	}
	const box = b.getBoundingClientRect()
	if (!box.height) return
	grown = true
	const unit = box.height / BUNA_B.height
	const [left = 0, top = 0] = BUNA_B.viewBox.split(" ").map(Number)
	const x = box.left + (BUNA_BELLY.cx - left) * unit
	const y = box.top + (BUNA_BELLY.cy - top) * unit
	const radius = BUNA_BELLY.opening * unit
	const reach = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))

	const veil = document.createElement("div")
	veil.className = "buna-veil"
	veil.setAttribute("aria-hidden", "true")
	veil.style.setProperty("--x", `${x}px`)
	veil.style.setProperty("--y", `${y}px`)
	veil.style.setProperty("--r", `${radius}px`)
	const mark = document.createElementNS("http://www.w3.org/2000/svg", "svg")
	mark.setAttribute("viewBox", BUNA_B.viewBox)
	mark.style.cssText = `left:${box.left}px;top:${box.top}px;width:${box.width}px;height:${box.height}px;transform-origin:${x - box.left}px ${y - box.top}px`
	const path = document.createElementNS("http://www.w3.org/2000/svg", "path")
	path.setAttribute("d", BUNA_B.path)
	mark.append(path)
	veil.append(mark)
	document.body.append(veil)

	const end = veil.animate(
		{ "--grow": [1, reach / radius] } as unknown as PropertyIndexedKeyframes,
		{ duration: GROW_MS, easing: "ease-in-out", fill: "both" },
	)
	const remove = () => veil.remove()
	end.finished.then(remove, remove)
}
