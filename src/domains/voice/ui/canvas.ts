// One canvas per voice surface, drawn at most 30 times a second and not at all while the page is
// hidden (plan 1.9). The drawing reads the live level straight from the controller each frame, so
// a call never re-renders React at audio rate.
import { type RefObject, useEffect, useRef } from "react"

export const MAX_FPS = 30
const FRAME_MS = 1000 / MAX_FPS

export interface Frame {
	ctx: CanvasRenderingContext2D
	width: number
	height: number
	/** Milliseconds since the loop started. */
	t: number
	/** Reads a colour token (`--color-…`) as the canvas resolves it right now (theme aware). */
	color(token: string): string
}

/**
 * Runs `draw` while `running`, capped at 30 fps, paused while the page is hidden. With `still`
 * (reduced motion) it still repaints at the cap, but `t` stays at 0 so nothing travels: only the
 * level may change what is drawn.
 */
export function useCanvasLoop(
	ref: RefObject<HTMLCanvasElement | null>,
	draw: (frame: Frame) => void,
	{ running, still }: { running: boolean; still: boolean },
): void {
	const drawRef = useRef(draw)
	drawRef.current = draw
	useEffect(() => {
		const canvas = ref.current
		const ctx = canvas?.getContext("2d")
		if (!canvas || !ctx || !running) return
		const styles = getComputedStyle(canvas)
		const color = (token: string) => styles.getPropertyValue(token).trim() || "transparent"
		let raf = 0
		let last = 0
		const start = performance.now()
		const paint = (now: number) => {
			const dpr = window.devicePixelRatio || 1
			const width = canvas.clientWidth
			const height = canvas.clientHeight
			if (canvas.width !== Math.round(width * dpr)) canvas.width = Math.round(width * dpr)
			if (canvas.height !== Math.round(height * dpr)) canvas.height = Math.round(height * dpr)
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
			ctx.clearRect(0, 0, width, height)
			drawRef.current({ ctx, width, height, t: still ? 0 : now - start, color })
		}
		const tick = (now: number) => {
			raf = requestAnimationFrame(tick)
			if (now - last < FRAME_MS - 1) return
			last = now
			paint(now)
		}
		const resume = () => {
			cancelAnimationFrame(raf)
			if (document.visibilityState === "hidden") return
			raf = requestAnimationFrame(tick)
		}
		paint(performance.now())
		resume()
		document.addEventListener("visibilitychange", resume)
		return () => {
			cancelAnimationFrame(raf)
			document.removeEventListener("visibilitychange", resume)
		}
	}, [ref, running, still])
}
