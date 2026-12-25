// The picture on the Plan card: one cake stand for the household's plan. Cloud Free has a small
// meringue nest on it, Cloud Plus the whole pavlova, standing out over the card's top edge. When
// Cloud Plus arrives while the person watches (`build`), the pavlova is put together in place: the
// nest puffs up, the cream goes on, the berries drop. Its box is reserved, so the words under
// it stay where they are. Reduced motion: one picture fades into the other. Decorative: the words say it.
import { type RefObject, useEffect, useRef, useState } from "react"
import { cn } from "@/design-system/cn"
import { useReducedMotion } from "@/design-system/motion"
import {
	BERRIES,
	type CakeLayer,
	CREAM,
	cakeSrc,
	FALLEN,
	fallFrames,
	MERINGUE,
	PHOTO,
	springFrames,
} from "./plan-cake"

const CUT = (PHOTO.rise / PHOTO.height) * 100
const LAYERS = [MERINGUE, CREAM, ...BERRIES, FALLEN]
/** How long the layers may take to load before the finished cake simply shows. */
const PATIENCE_MS = 4000

/** The room above a card whose cake stands out of it (a share of its width: PHOTO.rise). */
export const CAKE_ROOM = "mt-[12.5%] desktop:mt-[9.9%] [@media(max-height:480px)]:mt-0"

/** Puts the cake together: every layer's own movement, on the compositor. Resolves once it stands. */
async function putTogether(stage: HTMLElement): Promise<void> {
	const at = (layer: CakeLayer) => stage.querySelector<HTMLElement>(`[data-layer=${layer.file}]`)
	const run = (layer: CakeLayer, frames: Keyframe[], duration: number) =>
		at(layer)?.animate(frames, { duration, delay: layer.at, fill: "both" }).finished
	const show = (layer: CakeLayer, duration: number) =>
		at(layer)?.animate([{ opacity: 0 }, { opacity: 1 }], {
			duration,
			delay: layer.at,
			fill: "both",
		})
	show(MERINGUE, 60)
	show(CREAM, 120)
	stage
		.querySelector("[data-nest]")
		?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 80, delay: 60, fill: "both" })
	await Promise.all([
		run(
			MERINGUE,
			// Starts the size and place of the nest; wide before tall, the way it spreads.
			springFrames(0.31, (v) => ({
				scale: `${v} ${v - (1 - v) * 0.12}`,
				translate: `${(1 - v) * 3.6}% ${(1 - v) * -8.6}%`,
			})),
			900,
		),
		run(
			CREAM,
			springFrames(0.55, (v) => ({ scale: `${v} ${v}`, translate: `0 ${(1 - v) * 40}%` })),
			760,
		),
		...BERRIES.map((berry, i) => {
			const turn = i % 2 ? 14 : -14
			return run(
				berry,
				fallFrames(1, (above, t) => ({
					translate: `0 calc(${-above} * var(--cake-drop))`,
					rotate: `${above * turn}deg`,
					opacity: Math.min(1, t * 5),
				})),
				460,
			)
		}),
		run(
			FALLEN,
			fallFrames(1, (above, t) => ({
				translate: `${above * -30}% calc(${-above} * var(--cake-drop))`,
				opacity: Math.min(1, t * 5),
			})),
			520,
		),
	])
}

/** "nest" until the cake is wanted, "building" while it is put together, "cake" once it stands. */
function useCake(stage: RefObject<HTMLElement | null>, wanted: boolean, build: boolean) {
	const moves = !useReducedMotion()
	const [stands, setStands] = useState(false)
	const builds = wanted && build && moves && !stands
	useEffect(() => {
		if (!builds || !stage.current) return
		let live = true
		const done = () => live && setStands(true)
		const images = [...stage.current.querySelectorAll("img")]
		const patience = new Promise((_, reject) => setTimeout(reject, PATIENCE_MS))
		Promise.race([Promise.all(images.map((image) => image.decode())), patience])
			.then(() => (live && stage.current ? putTogether(stage.current) : undefined))
			.then(done, done)
		return () => {
			live = false
		}
	}, [builds, stage])
	// The plan went back while the page is open: the layers let go, and the nest is there again.
	useEffect(() => {
		if (wanted) return
		for (const move of stage.current?.getAnimations({ subtree: true }) ?? []) move.cancel()
	}, [wanted, stage])
	return wanted && !builds ? "cake" : builds ? "building" : "nest"
}

/** One whole photo of the stand. It fades in once it has loaded, and out when it isn't the one. */
function Photo({
	file,
	shown = true,
	onError,
}: {
	file: string
	shown?: boolean
	onError: () => void
}) {
	const [loaded, setLoaded] = useState(false)
	return (
		<img
			src={cakeSrc(file)}
			alt=""
			draggable={false}
			onLoad={() => setLoaded(true)}
			onError={onError}
			className={cn(
				"absolute inset-0 size-full max-w-none select-none transition-opacity duration-(--dur-color) ease-out",
				shown && loaded ? "opacity-100" : "opacity-0",
			)}
		/>
	)
}

interface PlanCakeProps {
	/** The household is on Cloud Plus. */
	plus: boolean
	/** Put the cake together when it arrives. */
	build: boolean
	/** The picture can't be shown: the card does without it. */
	onBroken: () => void
}

export function PlanCake({ plus: paid, build, onBroken }: PlanCakeProps) {
	// Without the finished cake's photo, a stand already on the page stays as it is.
	const [cakeFailed, setCakeFailed] = useState(false)
	const plus = paid && !cakeFailed
	const stage = useRef<HTMLDivElement>(null)
	const phase = useCake(stage, plus, build)
	const noCake = () => (build ? setCakeFailed(true) : onBroken())
	// A phone shows the middle of the photo, larger.
	const scene =
		"absolute inset-y-0 left-[-11.2%] w-[126.3%] desktop:left-0 desktop:w-full [--cake-drop:5rem]"
	return (
		<div
			ref={stage}
			aria-hidden
			data-plan-cake
			className="pointer-events-none relative mt-[-12.5%] aspect-[1216/770] w-full shrink-0 desktop:mt-[-9.9%] desktop:aspect-[1536/770] [@media(max-height:480px)]:hidden"
		>
			{/* The photo itself, under the card's top edge and in its corners. */}
			<div
				className="absolute inset-x-0 bottom-0 overflow-hidden rounded-t-card"
				style={{ top: `${CUT}%` }}
			>
				<div
					className="absolute inset-x-0 bottom-0"
					style={{ height: `${100 / (1 - CUT / 100)}%` }}
				>
					<div className={scene}>
						{build ? <Photo file="empty" onError={onBroken} /> : null}
						{plus && !build ? null : (
							<div data-nest className="absolute inset-0">
								<Photo file="free" onError={onBroken} />
							</div>
						)}
						{plus ? <Photo file="plus" shown={phase === "cake"} onError={noCake} /> : null}
					</div>
				</div>
			</div>
			{/* What stands on it, free to rise over the edge. */}
			<div className="absolute inset-0 overflow-x-clip">
				<div className={scene}>
					{build
						? LAYERS.map((layer) => (
								<img
									key={layer.file}
									data-layer={layer.file}
									src={cakeSrc(layer.file)}
									alt=""
									draggable={false}
									className="absolute h-auto max-w-none origin-bottom select-none opacity-0"
									style={{ left: `${layer.x}%`, top: `${layer.y}%`, width: `${layer.w}%` }}
								/>
							))
						: null}
					{plus ? (
						<div
							className="absolute inset-0"
							// A hair past the edge, so the two halves of the photo leave no line between them.
							style={{ clipPath: `inset(0 15% ${100 - CUT - 1}% 15%)` }}
						>
							<Photo file="plus" shown={phase === "cake"} onError={noCake} />
						</div>
					) : null}
				</div>
			</div>
		</div>
	)
}
