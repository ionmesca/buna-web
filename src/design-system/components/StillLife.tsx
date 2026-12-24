// An empty screen's picture (art/still-lifes.ts): cut-out photos that settle into place once, the
// first time each picture is shown after the app opens, and stand still from then on. It waits for
// its photos, so nothing moves half loaded. Its box is reserved, loaded or not, so the words never
// shift; photos that fail or take too long leave a glyph in it. Reduced motion: a 150 ms fade, no
// movement. Decorative: hidden from assistive tech, the words say it.
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react"
import {
	STAGE,
	STILL_LIVES,
	type StillLifeLayer,
	type StillLifeName,
	stillLifeSrc,
} from "../art/still-lifes"
import { cn } from "../cn"
import { useReducedMotion } from "../motion"

export type { StillLifeName }

export interface StillLifeProps {
	name: StillLifeName
	/** Shown in its place when a photo can't load. */
	fallback?: ReactNode
	/** Settle even if this picture already has. Stories and the art review use it. */
	replay?: boolean
	/** Sets the width; the height follows (4:3). */
	className?: string
}

/** How long the photos may take before the fallback shows. */
const PATIENCE_MS = 5000

const settled = new Set<StillLifeName>()

const share = (value: number, whole: number) => `${(value / whole) * 100}%`

function layerStyle(layer: StillLifeLayer, atRest: boolean, moves: boolean): CSSProperties {
	const { x = 0, y = 0, turn = 0 } = (moves && !atRest && layer.from) || {}
	const wait = moves ? (layer.delay ?? 0) : 0
	const settle = `${layer.ms}ms var(--ease-enter) ${wait}ms`
	return {
		left: share(layer.x, STAGE.width),
		top: share(layer.y, STAGE.height),
		width: share(layer.w, STAGE.width),
		clipPath: layer.clipTop ? `inset(${layer.clipTop * 100}% 0 0)` : undefined,
		transformOrigin: layer.pivot,
		translate: `${share(x, layer.w)} ${share(y, layer.h)}`,
		rotate: `${(layer.turn ?? 0) + turn}deg`,
		opacity: atRest ? 1 : 0,
		transition: [
			moves && `translate ${settle}, rotate ${settle}`,
			`opacity var(--dur-press) var(--ease-out) ${layer.waits ? 0 : wait}ms`,
		]
			.filter(Boolean)
			.join(", "),
	}
}

export function StillLife({ name, fallback, replay = false, className }: StillLifeProps) {
	const layers: readonly StillLifeLayer[] = STILL_LIVES[name]
	const stage = useRef<HTMLDivElement>(null)
	const moves = !useReducedMotion()
	const [still] = useState(() => !replay && settled.has(name))
	const [phase, setPhase] = useState<"start" | "rest" | "failed">(still ? "rest" : "start")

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
				settled.add(name)
				// The next frame, so the starting place has been drawn and there is something to move from.
				frame = requestAnimationFrame(() => setPhase((now) => (now === "start" ? "rest" : now)))
			},
			() => live && setPhase("failed"),
		)
		return () => {
			live = false
			clearTimeout(timer)
			cancelAnimationFrame(frame)
		}
	}, [name])

	const box = cn("relative aspect-[4/3] w-40", className)
	if (phase === "failed")
		return (
			<div aria-hidden className={cn(box, "grid place-content-center")}>
				{fallback}
			</div>
		)
	return (
		<div ref={stage} aria-hidden data-still-life={name} className={box}>
			{layers.map((layer) => (
				<img
					key={`${layer.src}-${layer.clipTop ?? 0}`}
					src={stillLifeSrc(layer.src)}
					alt=""
					width={layer.w * 3}
					height={layer.h * 3}
					draggable={false}
					className="absolute h-auto max-w-none select-none"
					style={layerStyle(layer, phase === "rest", moves)}
				/>
			))}
		</div>
	)
}
