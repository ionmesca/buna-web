// The dishes on offer, one in the middle and the next ones cut by the edges. Buna's stand on their plates and
// roll; as soon as one of them only has a photo, all are photos, because a square picture can't roll. The
// last place is for something else (`last`): a clean plate or an empty card with a plus.
import "./ask.css"
import { useEffect, useEffectEvent, useImperativeHandle, useRef, useState } from "react"
import { cn } from "@/design-system/cn"
import { FadeImage } from "@/design-system/components/FadeImage"
import { IconButton } from "@/design-system/components/IconButton"
import { SkeletonBlock, useSkeletonGrace } from "@/design-system/components/Skeleton"
import { Thumb } from "@/design-system/components/Thumb"
import { Icon } from "@/design-system/icons/Icon"
import type { OfferedDish } from "../../offer"
import { Plate } from "../DishPicture"
import { Roll } from "./roll"

export type WheelSize = "page" | "list" | "card"

const HEIGHT: Record<WheelSize, string> = {
	page: "max-h-82 min-h-36 flex-1 basis-82",
	list: "h-55",
	card: "h-68",
}

const Plus = () => (
	<Icon name="add" size="hero" className="absolute inset-0 m-auto text-label-secondary" />
)

function SomethingElse({ plates }: { plates: boolean }) {
	return plates ? (
		<span className="relative block size-full">
			<Plate />
			<Plus />
		</span>
	) : (
		<span className="relative block size-full rounded-panel border-2 border-separator border-dashed bg-surface">
			<Plus />
		</span>
	)
}

function Dish({ dish, plates, onLost }: { dish: OfferedDish; plates: boolean; onLost(): void }) {
	if (!plates || !dish.cutoutUrl)
		return (
			<Thumb
				src={dish.imageUrl ?? dish.cutoutUrl}
				alt=""
				pale={dish.drawn}
				soon
				className="size-full rounded-panel shadow-card-lift"
			/>
		)
	return (
		// The picture has room around the dish, so it reaches out of its place.
		<span className="relative block size-full scale-130">
			<FadeImage src={dish.cutoutUrl} alt="" loading="eager" waiting={null} onError={onLost} />
		</span>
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
	const [lost, setLost] = useState(false)
	const plates = !lost && dishes.every((dish) => dish.cutoutUrl)
	const box = useRef<HTMLDivElement>(null)
	const roll = useRef<Roll | null>(null)
	const came = useRef(false)
	const start = useEffectEvent((wheel: HTMLElement) => {
		const rolling = new Roll(wheel, { plates, at, from: came.current ? 0 : from, onShown: onAt })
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
	}, [plates, order])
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
				<div key={dish.key} className={cn("dinner", plates && "dinner-plate")}>
					<Dish dish={dish} plates={plates} onLost={() => setLost(true)} />
				</div>
			))}
			<div className="dinner">
				{/* A plate that has turned is another thing than an empty card. */}
				<SomethingElse key={String(plates)} plates={plates} />
			</div>
		</div>
	)
}

/** While the dishes are read: one pale card where they will be, if that takes long enough to be seen. */
export function WheelOnItsWay({ size }: { size: WheelSize }) {
	const show = useSkeletonGrace(true)
	return (
		<div className={cn("dinner-wheel relative w-full", HEIGHT[size])}>
			{show ? <SkeletonBlock className="dinner rounded-panel" /> : null}
		</div>
	)
}

/** One before or one after, for a mouse, the keyboard and a screen reader; a finger swipes. */
export function Arrow({ way, onPress }: { way: 1 | -1; onPress(): void }) {
	return (
		<IconButton
			icon={way < 0 ? "chevronLeft" : "chevronRight"}
			register="round"
			size="touch"
			aria-label={way < 0 ? "The dinner before" : "Another dinner"}
			onClick={onPress}
			className="pointer-coarse:not-focus-visible:sr-only"
		/>
	)
}
