// Opening the app, while it works out who is here: nothing for a short grace (most answers land
// sooner), then the b, which opens, and a slice of fruit turns inside it. The first time the app is
// ready the opening grows until you are in; it covers a page that is already there, and nobody waits
// for it. Reduced motion: the open b with a slice at rest, and no growing.
import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { BUNA_B, BUNA_BELLY } from "@/design-system/art/buna-mark.art"
import { prefersReducedMotion } from "@/design-system/motion"
import grapefruit from "./assets/opening-grapefruit.webp"
import kiwi from "./assets/opening-kiwi.webp"
import lemon from "./assets/opening-lemon.webp"
import orange from "./assets/opening-orange.webp"
import { growOpening } from "./grow-opening"

const GRACE_MS = 150
const SLICE_MS = 1100
const SLICES = [orange, kiwi, lemon, grapefruit]
const HEIGHT = 112

export function Splash({ label = "Loading" }: { label?: string }) {
	const [shown, setShown] = useState(false)
	useEffect(() => {
		const timer = setTimeout(() => setShown(true), GRACE_MS)
		return () => clearTimeout(timer)
	}, [])
	return (
		<main
			aria-busy="true"
			aria-label={label}
			className="flex min-h-dvh items-center justify-center bg-background"
		>
			{shown ? <OpeningB /> : null}
		</main>
	)
}

/** The b with its belly open. It opens once its first slice is there to be seen. */
function OpeningB() {
	const [open, setOpen] = useState(false)
	const [slice, setSlice] = useState(0)
	const ref = useRef<HTMLDivElement>(null)
	useEffect(() => {
		if (!open || prefersReducedMotion()) return
		// The slice on show stays until the next one is there: on a slow line the b is never empty.
		const next = new Image()
		next.src = SLICES[(slice + 1) % SLICES.length] ?? ""
		let turn: ReturnType<typeof setTimeout> | undefined
		let gone = false
		const since = performance.now()
		next.decode().then(
			() => {
				if (gone) return
				const wait = SLICE_MS - (performance.now() - since)
				turn = setTimeout(() => setSlice((i) => (i + 1) % SLICES.length), Math.max(0, wait))
			},
			() => {},
		)
		return () => {
			gone = true
			clearTimeout(turn)
		}
	}, [open, slice])
	// A layout effect: its cleanup still finds the b on the page, to grow from.
	useLayoutEffect(() => {
		const b = ref.current
		if (!open || !b) return
		return () => growOpening(b)
	}, [open])
	const [left = 0, top = 0, width = 1, height = 1] = BUNA_B.viewBox.split(" ").map(Number)
	const share = (value: number, of: number) => `${(value / of) * 100}%`
	const inner = 2 * BUNA_BELLY.opening - 4
	return (
		<div
			ref={ref}
			data-open={open || undefined}
			className="group relative"
			style={{ height: HEIGHT, aspectRatio: `${width} / ${height}` }}
		>
			<svg viewBox={BUNA_B.viewBox} className="size-full text-brand" aria-hidden="true">
				<path d={BUNA_B.path} fill="currentColor" />
				<circle
					cx={BUNA_BELLY.cx}
					cy={BUNA_BELLY.cy}
					r={BUNA_BELLY.opening}
					className="buna-opening fill-background"
					style={{ transformOrigin: `${BUNA_BELLY.cx}px ${BUNA_BELLY.cy}px` }}
				/>
			</svg>
			<div
				className="buna-opening absolute"
				style={{
					left: share(BUNA_BELLY.cx - left - inner / 2, width),
					top: share(BUNA_BELLY.cy - top - inner / 2, height),
					width: share(inner, width),
					height: share(inner, height),
				}}
			>
				<img
					key={slice}
					src={SLICES[slice]}
					alt=""
					className="buna-slice size-full"
					onLoad={() => setOpen(true)}
				/>
			</div>
		</div>
	)
}
