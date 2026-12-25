// The face of a dish with no photo (native PlatePlaceholder): the Plate Studio plate it would be
// served on, with a small drawing of the dish in the middle when the title says what it is, and a
// plain plate when it does not. In a row's thumb the plate is seen from closer, so the drawing still
// reads; dimmed in dark, like every pale picture. Never a logo. Always still: these live in lists and grids.
import { type RefObject, useLayoutEffect, useRef, useState } from "react"
import { plateFor, plateLayout, plateSrc } from "../art/plates"
import { cn } from "../cn"
import { Doodle, type DoodleName } from "./Doodle"
import { FadeImage, ImageFrame } from "./FadeImage"

function useFrameSize(ref: RefObject<HTMLElement | null>) {
	const [size, setSize] = useState<{ width: number; height: number }>()
	useLayoutEffect(() => {
		const node = ref.current
		if (!node) return
		// The same size keeps the same object, so a plate shown again (a kept screen) is not drawn again.
		const measure = () => {
			const width = node.clientWidth
			const height = node.clientHeight
			setSize((now) => (now?.width === width && now.height === height ? now : { width, height }))
		}
		measure()
		const observer = new ResizeObserver(measure)
		observer.observe(node)
		return () => observer.disconnect()
	}, [ref])
	return size
}

/** The plate photo and its drawing, filling the nearest positioned frame. */
export function PlateArt({
	dish,
	alt = "",
	small,
}: {
	dish?: string
	alt?: string
	small: boolean
}) {
	const plate = plateFor(dish)
	const ref = useRef<HTMLDivElement>(null)
	const size = useFrameSize(ref)
	const layout = size && plateLayout(plate, size.width, size.height)
	return (
		<div ref={ref} className="absolute inset-0">
			<div className="absolute" style={{ inset: `${50 - 50 * (layout?.zoom ?? 1)}%` }}>
				<FadeImage key={plate.id} src={plateSrc(plate, small)} alt={alt} pale>
					{layout?.doodle ? (
						<div
							className="absolute top-1/2 left-1/2 -translate-1/2 mix-blend-multiply"
							style={{ width: layout.drawing, height: layout.drawing }}
						>
							<Doodle
								name={layout.doodle as DoodleName}
								look="colour"
								lineWidth={layout.lineWidth}
								className="size-full"
							/>
						</div>
					) : null}
				</FadeImage>
			</div>
		</div>
	)
}

export type DishPlateSize = "thumb" | "card" | "hero"

const FRAME: Record<DishPlateSize, string> = {
	thumb: "size-16 rounded-row",
	card: "aspect-[4/3] w-full rounded-card",
	hero: "aspect-[4/3] w-full",
}

export interface DishPlateProps {
	/** The dish's title: the plate and drawing are read from it. Omit for the plain plate. */
	dish?: string
	/** `thumb` (rows, pickers; the small photo), `card` (4:3 cards), `hero` (the Read page). */
	size?: DishPlateSize
	/** Usually empty: the title beside the plate names the dish. */
	alt?: string
	/** Overrides the size's default frame (dimensions, radius). */
	className?: string
}

export function DishPlate({ dish, size = "card", alt = "", className }: DishPlateProps) {
	return (
		<ImageFrame className={cn(FRAME[size], className)}>
			<PlateArt dish={dish} alt={alt} small={size === "thumb"} />
		</ImageFrame>
	)
}
