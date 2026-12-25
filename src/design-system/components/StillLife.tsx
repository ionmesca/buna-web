// An empty screen's picture (art/still-lifes.ts): cut-out photos that settle into place once, the
// first time each picture is shown after the app opens, and stand still from then on. It waits for
// its photos, so nothing moves half loaded. Its box is reserved, loaded or not, so the words never
// shift; photos that fail or take too long leave a glyph in it. Steam is the one thing that goes on,
// while Buna works (`steaming`). Reduced motion: a 150 ms fade, no movement. Decorative: hidden from
// assistive tech, the words say it.
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react"
import {
	STAGE,
	STILL_LIVES,
	type StillLifeLayer,
	type StillLifeName,
	stillLifeSrc,
} from "../art/still-lifes"
import { cn } from "../cn"
import { Icon, type IconName } from "../icons/Icon"
import { useReducedMotion } from "../motion"

export type { StillLifeName }

export interface StillLifeProps {
	name: StillLifeName
	/** Shown in its place when a photo can't load. Its own glyph by default. */
	fallback?: ReactNode
	/** Settle even if this picture already has. Stories and the art review use it. */
	replay?: boolean
	/** The kettle's steam. Off while its import waits for its turn: nothing is cooking yet. */
	steaming?: boolean
	/** Sets the width; the height follows (4:3). */
	className?: string
}

/** How long the photos may take before the fallback shows. */
const PATIENCE_MS = 5000

const GLYPH: Record<StillLifeName, IconName> = {
	bag: "shopping",
	calendar: "plan",
	pot: "plan",
	canisters: "pantry",
	cookbook: "recipe",
	colander: "filter",
	eggshell: "noRecipeFound",
	toast: "warning",
	notepad: "history",
	skillet: "stack",
	jarShelf: "archive",
	seedling: "recipe",
	wiltedBasil: "link",
	kettle: "importRecipe",
	tastingSpoon: "attention",
	dryingRack: "done",
}

/** A glyph where a picture would stand: native draws it at 32 pt, the icon's 1.3 em box. */
export function StateGlyph({ name }: { name: IconName }) {
	return (
		<span className="text-[calc(32px/1.3)] text-label-secondary">
			<Icon name={name} />
		</span>
	)
}

const settled = new Set<StillLifeName>()

const share = (value: number, whole: number) => `${(value / whole) * 100}%`

function layerStyle(layer: StillLifeLayer, atRest: boolean, moves: boolean): CSSProperties {
	const { x = 0, y = 0, turn = 0, scale = [1, 1] } = (moves && !atRest && layer.from) || {}
	const wait = moves ? (layer.delay ?? 0) : 0
	const settle = `${layer.ms}ms var(--ease-enter) ${wait}ms`
	return {
		left: share(layer.x, STAGE.width),
		top: share(layer.y, STAGE.height),
		width: share(layer.w, STAGE.width),
		transformOrigin: layer.pivot,
		translate: `${share(x, layer.w)} ${share(y, layer.h)}`,
		rotate: `${(layer.turn ?? 0) + turn}deg`,
		scale: scale.join(" "),
		opacity: atRest ? 1 : 0,
		transition: [
			moves && `translate ${settle}, rotate ${settle}, scale ${settle}`,
			`opacity var(--dur-press) var(--ease-out) ${layer.waits ? 0 : wait}ms`,
		]
			.filter(Boolean)
			.join(", "),
	}
}

/** Steam shows only through its own loop, so it comes up from nothing, the second wisp half a turn
 * after the first. `offset` keeps two kettles side by side out of step. */
function steamStyle(layer: StillLifeLayer, moves: boolean, offset: number): CSSProperties {
	if (!moves) return {}
	return {
		opacity: 0,
		animationDelay: `calc(var(--dur-steam) * ${offset + (layer.steam === 2 ? 0.5 : 0)})`,
	}
}

/** Another picture starts afresh: it waits for its own photos and settles in its own turn. */
export function StillLife(props: StillLifeProps) {
	return <Scene key={props.name} {...props} />
}

function Scene({
	name,
	fallback = <StateGlyph name={GLYPH[name]} />,
	replay = false,
	steaming = true,
	className,
}: StillLifeProps) {
	const layers: readonly StillLifeLayer[] = STILL_LIVES[name]
	const shown = steaming ? layers : layers.filter((layer) => !layer.steam)
	const stage = useRef<HTMLDivElement>(null)
	const moves = !useReducedMotion()
	const [still] = useState(() => !replay && settled.has(name))
	const [offset] = useState(() => Math.random() * 0.4)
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
			{shown.map((layer) => (
				<img
					key={`${layer.src}-${layer.steam ?? 0}`}
					src={stillLifeSrc(layer.src)}
					alt=""
					width={layer.w * 3}
					height={layer.h * 3}
					draggable={false}
					className={cn(
						"absolute h-auto max-w-none select-none",
						phase === "rest" && layer.steam && "animate-steam",
						// Held still, one wisp is enough.
						layer.steam === 2 && "motion-reduce:hidden",
					)}
					style={{
						...layerStyle(layer, phase === "rest", moves),
						...(layer.steam && steamStyle(layer, moves, offset)),
					}}
				/>
			))}
		</div>
	)
}
