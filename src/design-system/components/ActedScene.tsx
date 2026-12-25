// Plays a food scene (art/food-scenes.ts) once and leaves it at rest on its last moment; one that
// loops goes on while Buna works. The scene is sampled once into keyframes for each thing in it, so
// the browser moves them by itself, off the main thread. The resting place is plain style: with
// reduced motion, or a second time, it simply stands there. StillLife waits for the photos first.
import { type CSSProperties, type RefObject, useLayoutEffect, useState } from "react"
import type { FoodScene, Pose, Sprite } from "../art/food-motion"
import { stillLifeSrc } from "../art/still-lifes"
import { cn } from "../cn"
import { useReducedMotion } from "../motion"

const FRAMES_PER_SECOND = 60

const percent = (value: number, whole: number) =>
	`${Math.round((value / whole) * 1_000_000) / 10_000}%`

/** Moved from where it rests, which `left` and `top` say. */
function moved(sprite: Sprite, rest: Pose, { x, y, turn = 0, scale = [1, 1] }: Pose): string {
	const place = `translate(${percent(x - rest.x, sprite.w)}, ${percent(y - rest.y, sprite.h)})`
	return `${place} rotate(${turn.toFixed(2)}deg) scale(${scale[0].toFixed(4)}, ${scale[1].toFixed(4)})`
}

const look = (sprite: Sprite, rest: Pose, pose: Pose) => ({
	transform: moved(sprite, rest, pose),
	opacity: pose.opacity ?? 1,
})

/** Sets the scene going in `stage`; the return stops it. */
export function act(stage: HTMLElement, scene: FoodScene, startAt = 0): () => void {
	const duration = scene.seconds * 1000
	const count = Math.round(scene.seconds * FRAMES_PER_SECOND)
	const moments = Array.from({ length: count + 1 }, (_, i) => scene.at((i / count) * scene.seconds))
	const rest = moments[count] ?? {}
	const playing = Object.entries(scene.sprites).flatMap(([key, sprite]) => {
		const place = rest[key]
		const element = stage.querySelector(`[data-sprite="${key}"]`)
		if (!place || !element) return []
		const frames = moments.map((moment) => look(sprite, place, moment[key] ?? place))
		const [first] = frames
		const stands = frames.every(
			(frame) => frame.transform === first?.transform && frame.opacity === first.opacity,
		)
		if (stands) return []
		const animation = element.animate(frames, {
			duration,
			iterations: scene.loops ? Number.POSITIVE_INFINITY : 1,
		})
		animation.currentTime = startAt * duration
		return [animation]
	})
	return () => {
		for (const animation of playing) animation.cancel()
	}
}

function spriteStyle({ stage }: FoodScene, sprite: Sprite, rest: Pose): CSSProperties {
	return {
		left: percent(rest.x - sprite.w / 2, stage.width),
		top: percent(rest.y - sprite.h / 2, stage.height),
		width: percent(sprite.w, stage.width),
		aspectRatio: `${sprite.w} / ${sprite.h}`,
		...look(sprite, rest, rest),
	}
}

export interface ActedSceneProps {
	scene: FoodScene
	stage: RefObject<HTMLDivElement | null>
	/** The photos are in: show it. */
	ready: boolean
	/** Play it, now that it is ready. Off, it stands at rest. */
	playing: boolean
	/** Which picture this is, for tests and films. */
	name?: string
	className?: string
}

export function ActedScene({ scene, stage, ready, playing, name, className }: ActedSceneProps) {
	const moves = !useReducedMotion()
	// Tiles side by side are out of step.
	const [startAt] = useState(() => (scene.loops ? Math.random() : 0))
	const rest = scene.at(scene.seconds)
	// Before the paint that shows it, so its first moment is the first thing seen.
	useLayoutEffect(() => {
		if (!ready || !playing || !moves || !stage.current) return
		return act(stage.current, scene, startAt)
	}, [ready, playing, moves, stage, scene, startAt])
	return (
		<div
			ref={stage}
			aria-hidden
			data-still-life={name}
			className={cn(
				"relative transition-opacity duration-(--dur-press) ease-out",
				ready ? "opacity-100" : "opacity-0",
				scene.leaves &&
					"overflow-clip [mask-image:linear-gradient(to_right,black_90%,transparent)]",
				className,
			)}
			style={{ aspectRatio: `${scene.stage.width} / ${scene.stage.height}` }}
		>
			{Object.entries(scene.sprites).map(([key, sprite]) => (
				<img
					key={key}
					data-sprite={key}
					src={stillLifeSrc(sprite.src)}
					alt=""
					draggable={false}
					className="absolute max-w-none select-none"
					style={spriteStyle(scene, sprite, rest[key] ?? { x: 0, y: 0 })}
				/>
			))}
		</div>
	)
}
