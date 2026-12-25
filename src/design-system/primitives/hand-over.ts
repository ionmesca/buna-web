// One phone sheet handing over to another (a menu's row that asks a question or opens a form). Left
// alone the first is gone before the second has risen, and the page flashes bright between them. So
// the first stays where it is until the second covers it, and one scrim thins as the other thickens.
// It finds the leaving sheet itself: whatever opens the second needs to know nothing.

/** The second sheet is most of the way up by then (`ease-drawer` starts fast), ms. */
const COVERED = 110
/** The frames a sheet needs before its own transition starts, ms. */
const STARTS = 32

function pauseLeaving(slot: string, ms: number, rate = 1) {
	const leaving = document.querySelectorAll(`[data-slot=${slot}][data-ending-style]`)
	for (const element of leaving)
		for (const animation of element.getAnimations()) {
			// The ref can run twice for one arrival.
			if (animation.playState === "paused") continue
			const at = animation.currentTime
			animation.pause()
			// Said outright, or the pause waits for the next frame and the sheet jumps once.
			animation.currentTime = at
			setTimeout(() => {
				animation.playbackRate = rate
				// Taken off the page meanwhile, there is nothing left to play.
				if (element.isConnected) animation.play()
			}, ms)
		}
}

/** The `ref` of a phone sheet's popup: runs as it arrives on the page. */
export function handOver(arrived: HTMLElement | null) {
	if (!arrived) return
	pauseLeaving("drawer-content", COVERED)
	// The leaving scrim takes the arriving one's time, so the two add up to one.
	pauseLeaving("drawer-overlay", STARTS, 250 / 350)
}
