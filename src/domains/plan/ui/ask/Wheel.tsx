// The dishes on offer, one in the middle and the next ones cut by the edges. All are as round as a plate and
// turn as they roll: one that is cut out of its picture stands on its own plate, any other photo is a full
// circle. The last place is for something else: a clean plate with a plus.
import "./ask.css"
import { useEffect, useEffectEvent, useImperativeHandle, useRef, useState } from "react"
import { cn } from "@/design-system/cn"
import { FadeImage, ImageFrame } from "@/design-system/components/FadeImage"
import { IconButton } from "@/design-system/components/IconButton"
import { SkeletonBlock, useSkeletonGrace } from "@/design-system/components/Skeleton"
import { Icon } from "@/design-system/icons/Icon"
import type { OfferedDish } from "../../offer"
import { Roll } from "./roll"

export type WheelSize = "page" | "list" | "card"

const HEIGHT: Record<WheelSize, string> = {
	page: "dinner-page",
	list: "h-55",
	card: "h-68",
}

/** Without a shadow of its own, which would turn with it. */
const CleanPlate = () => (
	<img src="/art/table/plate.webp" alt="" draggable={false} className="block size-full" />
)

const SomethingElse = () => (
	<span className="relative block size-full">
		<CleanPlate />
		<Icon name="add" size="hero" className="absolute inset-0 m-auto text-label-secondary" />
	</span>
)

/** Cut out where there is such a picture, else its photo; the plate alone when neither opens. */
function Dish({ dish }: { dish: OfferedDish }) {
	const [lost, setLost] = useState<string[]>([])
	const src = [dish.cutoutUrl, dish.imageUrl].find((url) => url && !lost.includes(url))
	if (!src) return <CleanPlate />
	const picture = (
		<FadeImage
			key={src}
			src={src}
			alt=""
			loading="eager"
			pale={dish.drawn && src === dish.imageUrl}
			onError={() => setLost([...lost, src])}
			{...(src === dish.cutoutUrl ? { waiting: null } : {})}
		/>
	)
	// A cut-out has room around the dish, so it reaches out of its place.
	return src === dish.cutoutUrl ? (
		<span className="relative block size-full scale-130">{picture}</span>
	) : (
		<ImageFrame className="size-full rounded-full">{picture}</ImageFrame>
	)
}

export interface WheelHandle {
	step(by: 1 | -1): void
	/** The picture in the middle, for the way to its evening. */
	middle(): HTMLElement | null
}

export function Wheel({
	ref,
	dishes,
	at,
	from,
	onAt,
	size,
}: {
	ref: React.Ref<WheelHandle>
	dishes: readonly OfferedDish[]
	/** The one in the middle; `dishes.length` is the last place. */
	at: number
	/** From how many before it they come rolling in, the first time they are shown. */
	from: number
	onAt(index: number, way: 1 | -1): void
	size: WheelSize
}) {
	const box = useRef<HTMLDivElement>(null)
	const roll = useRef<Roll | null>(null)
	const came = useRef(false)
	const start = useEffectEvent((wheel: HTMLElement) => {
		const rolling = new Roll(wheel, { at, from: came.current ? 0 : from, onShown: onAt })
		came.current = true
		return rolling
	})
	const order = dishes.map((dish) => dish.key).join()
	// biome-ignore lint/correctness/useExhaustiveDependencies: other dishes, or others in their place
	useEffect(() => {
		if (!box.current) return
		const rolling = start(box.current)
		roll.current = rolling
		return () => rolling.destroy()
	}, [order])
	// Another ask of this page went on to another dish.
	useEffect(() => roll.current?.show(at), [at])
	useImperativeHandle(ref, () => ({
		step: (by) => roll.current?.step(by),
		middle: () => box.current?.children[at] as HTMLElement | null,
	}))
	return (
		<div
			ref={box}
			aria-hidden="true"
			data-wheel=""
			className={cn(
				"dinner-wheel relative w-full cursor-grab touch-pan-y select-none overflow-x-clip active:cursor-grabbing",
				HEIGHT[size],
			)}
		>
			{dishes.map((dish) => (
				<div key={dish.key} className="dinner">
					{/* What turns (roll.ts); it stays when the picture in it is another one. */}
					<div className="size-full">
						<Dish dish={dish} />
					</div>
				</div>
			))}
			<div className="dinner">
				<SomethingElse />
			</div>
		</div>
	)
}

/** While the dishes are read: one pale circle where they will be, if that takes long enough to be seen. */
export function WheelOnItsWay({ size }: { size: WheelSize }) {
	const show = useSkeletonGrace(true)
	return (
		<div className={cn("dinner-wheel relative w-full", HEIGHT[size])}>
			{show ? <SkeletonBlock className="dinner rounded-full" /> : null}
		</div>
	)
}

/** One before or one after, for a mouse, the keyboard and a screen reader; a finger swipes. */
/** With nothing to step to it keeps its room, unseen. */
export function Arrow(props: { way: 1 | -1; alone: boolean; onPress(): void }) {
	const { way, alone, onPress } = props
	return (
		<IconButton
			icon={way < 0 ? "chevronLeft" : "chevronRight"}
			register="round"
			size="touch"
			aria-label={way < 0 ? "The dinner before" : "Another dinner"}
			onClick={onPress}
			className={cn("pointer-coarse:not-focus-visible:sr-only", alone && "invisible")}
		/>
	)
}
