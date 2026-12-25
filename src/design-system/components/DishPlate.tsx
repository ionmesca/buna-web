// The face of a dish with no photo (native PlatePlaceholder): the Plate Studio plate it would be
// served on, with a small drawing of the dish in the middle when the title says what it is, and a
// plain plate when it does not. In a row's thumb the plate is seen from closer, so the drawing still
// reads; dimmed in dark, like every pale picture. Never a logo. Always still: these live in lists and grids.
import type { CSSProperties } from "react"
import { plateFor, plateLayout, plateSrc } from "../art/plates"
import { cn } from "../cn"
import { Doodle, type DoodleName } from "./Doodle"
import { FadeImage, ImageFrame } from "./FadeImage"

/** The plate photo and its drawing, filling the nearest positioned frame. */
export function PlateArt({
	dish,
	alt = "",
	small,
	row = false,
}: {
	dish?: string
	alt?: string
	/** The photo for up to 128 px. */
	small: boolean
	/** A row's thumb: the plate is seen from closer. */
	row?: boolean
}) {
	const plate = plateFor(dish)
	const { zoom, doodle, drawing } = plateLayout(plate, row)
	return (
		<div className="plate-art absolute inset-0">
			<div className="absolute" style={{ inset: `${50 - 50 * zoom}%` }}>
				<FadeImage key={plate.id} src={plateSrc(plate, small)} alt={alt} pale>
					{doodle ? (
						<div
							className="plate-drawing absolute top-1/2 left-1/2 -translate-1/2 mix-blend-multiply"
							style={{ "--drawing": drawing } as CSSProperties}
						>
							<Doodle name={doodle as DoodleName} look="colour" className="size-full" />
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
			<PlateArt dish={dish} alt={alt} small={size === "thumb"} row={size === "thumb"} />
		</ImageFrame>
	)
}
