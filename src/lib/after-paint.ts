/** Runs `work` once the frame being drawn now is on screen. Returns its cancel. */
export function afterPaint(work: () => void): () => void {
	let timer: ReturnType<typeof setTimeout> | undefined
	const frame = requestAnimationFrame(() => {
		timer = setTimeout(work)
	})
	return () => {
		cancelAnimationFrame(frame)
		clearTimeout(timer)
	}
}
