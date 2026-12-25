// How the Cook wheel travels. The scroll itself lands at once; what glides is a transform on the
// column, from where its cards were seen to where they now are. The browser runs that on its own
// thread, so it stays smooth while the page is busy, and it can be caught at any point: a new move
// carries on from the same place at the same speed, a hand on the wheel stops it there.
import { spring as springPath } from "motion/react"
import { spring } from "@/design-system/motion"

const FRAME = 1000 / 60
/** No glide needs longer; the house spring settles well before. */
const LONGEST_MS = 1000

export interface Glide {
	/** The column was just moved `by` px (down is positive): travel there from where it was seen. */
	from(by: number): void
	/** Stop, and say how far from its place the column was at that moment. */
	stop(): number
}

export function createGlide(column: HTMLElement): Glide {
	let run: { animation: Animation; at: (ms: number) => number } | null = null
	/** Where the column is seen now, `later` ms ahead. */
	const seen = (later = 0) => (run ? run.at(Number(run.animation.currentTime ?? 0) + later) : 0)

	const stop = () => {
		const left = seen()
		run?.animation.cancel()
		run = null
		return left
	}

	return {
		stop,
		from(by) {
			const velocity = (seen(1) - seen()) * 1000
			const start = stop() + by
			if (Math.abs(start) < 1) return
			const path = springPath({ ...spring("snappy-morph"), keyframes: [start, 0], velocity })
			const at = (ms: number) => path.next(ms).value
			const frames: Keyframe[] = []
			let ms = 0
			for (; ms < LONGEST_MS && !path.next(ms).done; ms += FRAME)
				frames.push({ transform: `translateY(${at(ms)}px)` })
			frames.push({ transform: "none" })
			const animation = column.animate(frames, { duration: ms, easing: "linear" })
			// Caught in flight it runs from this very frame; left alone it would wait one, a stutter.
			if (velocity) animation.startTime = document.timeline.currentTime
			run = { animation, at }
		},
	}
}
