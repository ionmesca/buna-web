// The picture that says how things stand, first of all on an empty screen. Two kinds: food that acts
// the state out in a short scene (art/food-scenes.ts, ActedScene), and a kitchen thing whose cut-out
// layers settle into place (art/still-lifes.ts). Either moves once, the first time it is shown after
// the app opens, and stands still from then on; only the kernel of an import goes on, while Buna
// works on it (`working`). Its box is reserved, loaded or not, so the words never shift; photos that
// fail or take too long leave a glyph in it. Reduced motion: a 150 ms fade, no movement. Decorative:
// hidden from assistive tech, the words say it.
import { type CSSProperties, type ReactNode, useRef } from "react"
import type { FoodScene } from "../art/food-motion"
import { FOOD_SCENES, type FoodSceneName } from "../art/food-scenes"
import {
	type StillLifeName as SettledName,
	STAGE,
	STILL_LIVES,
	type StillLifeLayer,
	stillLifeSrc,
} from "../art/still-lifes"
import { cn } from "../cn"
import { Icon, type IconName } from "../icons/Icon"
import { useReducedMotion } from "../motion"
import { ActedScene } from "./ActedScene"
import { usePhotos, useSeen } from "./still-life-photos"

export type StillLifeName = SettledName | FoodSceneName

export interface StillLifeProps {
	name: StillLifeName
	/** Shown in its place when a photo can't load. Its own glyph by default. */
	fallback?: ReactNode
	/** Move even if this picture already has. Stories and the art review use it. */
	replay?: boolean
	/** An import's kernel trembles. Off while it waits for its turn: nothing is cooking yet. */
	working?: boolean
	/** Sets the width; the height follows. */
	className?: string
}

const GLYPH: Record<StillLifeName, IconName> = {
	bag: "shopping",
	calendar: "plan",
	canisters: "pantry",
	cookbook: "recipe",
	toast: "warning",
	jarShelf: "archive",
	tastingSpoon: "attention",
	dryingRack: "done",
	peaPod: "plan",
	pancakes: "recipe",
	avocado: "filter",
	gingerbread: "noRecipeFound",
	egg: "stack",
	bread: "history",
	fortuneCookie: "history",
	coldKernel: "importRecipe",
	heatingKernel: "importRecipe",
	dudKernel: "warning",
	clementine: "link",
	peel: "link",
}

/** A glyph where a picture would stand: native draws it at 32 pt, the icon's 1.3 em box. */
export function StateGlyph({ name }: { name: IconName }) {
	return (
		<span className="text-[calc(32px/1.3)] text-label-secondary">
			<Icon name={name} />
		</span>
	)
}

const isActed = (name: StillLifeName): name is FoodSceneName => name in FOOD_SCENES

/** Another picture starts afresh: it waits for its own photos and moves in its own turn. */
export function StillLife({ name, ...props }: StillLifeProps) {
	return isActed(name) ? (
		<Acted key={name} name={name} {...props} />
	) : (
		<Settled key={name} name={name} {...props} />
	)
}

function Acted({
	name,
	fallback = <StateGlyph name={GLYPH[name]} />,
	replay = false,
	working = true,
	className,
}: StillLifeProps & { name: FoodSceneName }) {
	const scene: FoodScene = FOOD_SCENES[name]
	const stage = useRef<HTMLDivElement>(null)
	const seen = useSeen(name, replay)
	const photos = usePhotos(stage, name, seen)
	// A whole scene is as wide as a phone's column, less where the window is low.
	const box = cn(scene.stage.width > 160 ? "w-[min(20rem,64dvh)] max-w-full" : "w-40", className)
	if (photos === "failed")
		return (
			<Fallback className={box} style={{ aspectRatio: scene.stage.width / scene.stage.height }}>
				{fallback}
			</Fallback>
		)
	return (
		<ActedScene
			scene={scene}
			stage={stage}
			ready={photos === "ready"}
			playing={scene.loops ? working : !seen}
			name={name}
			className={box}
		/>
	)
}

function Fallback({
	className,
	style,
	children,
}: {
	className: string
	style?: CSSProperties
	children: ReactNode
}) {
	return (
		<div aria-hidden className={cn(className, "grid place-content-center")} style={style}>
			{children}
		</div>
	)
}

const share = (value: number, whole: number) => `${(value / whole) * 100}%`

function layerStyle(layer: StillLifeLayer, atRest: boolean, moves: boolean): CSSProperties {
	const { x = 0, y = 0, turn = 0 } = (moves && !atRest && layer.from) || {}
	const wait = moves ? (layer.delay ?? 0) : 0
	const settle = `${layer.ms}ms var(--ease-enter) ${wait}ms`
	return {
		left: share(layer.x, STAGE.width),
		top: share(layer.y, STAGE.height),
		width: share(layer.w, STAGE.width),
		transformOrigin: layer.pivot,
		translate: `${share(x, layer.w)} ${share(y, layer.h)}`,
		rotate: `${(layer.turn ?? 0) + turn}deg`,
		opacity: atRest ? 1 : 0,
		transition: [
			moves && `translate ${settle}, rotate ${settle}`,
			`opacity var(--dur-press) var(--ease-out) ${wait}ms`,
		]
			.filter(Boolean)
			.join(", "),
	}
}

function Settled({
	name,
	fallback = <StateGlyph name={GLYPH[name]} />,
	replay = false,
	className,
}: StillLifeProps & { name: SettledName }) {
	const layers: readonly StillLifeLayer[] = STILL_LIVES[name]
	const stage = useRef<HTMLDivElement>(null)
	const moves = !useReducedMotion()
	const photos = usePhotos(stage, name, useSeen(name, replay))
	const box = cn("relative aspect-[4/3] w-40", className)
	if (photos === "failed") return <Fallback className={box}>{fallback}</Fallback>
	return (
		<div ref={stage} aria-hidden data-still-life={name} className={box}>
			{layers.map((layer) => (
				<img
					key={layer.src}
					src={stillLifeSrc(layer.src)}
					alt=""
					width={layer.w * 3}
					height={layer.h * 3}
					draggable={false}
					className="absolute h-auto max-w-none select-none"
					style={layerStyle(layer, photos === "ready", moves)}
				/>
			))}
		</div>
	)
}
