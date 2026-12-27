// Whether two fingers have made the page larger. Safari's own larger text (150%) reports a scale as well, so
// a pinch is what goes over the scale the page has while all of its height is on screen.
let own = 1

function atRest(view: VisualViewport) {
	if (Math.abs(view.height - window.innerHeight) <= 1) own = view.scale
}

export function pinched(): boolean {
	const view = window.visualViewport
	if (!view) return false
	atRest(view)
	return view.scale > own + 0.01
}

// Before anything asks: the page may be asked for the first time with the keyboard already up.
globalThis.window?.visualViewport?.addEventListener("resize", () => void pinched())
