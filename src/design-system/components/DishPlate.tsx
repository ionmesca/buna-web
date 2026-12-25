// The face of a dish with no photo (native PlatePlaceholder): the Plate Studio plate it would be
// served on, with a small drawing of the dish in the middle when the title says what it is, and a
// plain plate when it does not. Never a logo. Always still: these live in lists and grids.
// Also home to the image frame every dish picture shares (Thumb, TallyTag): the muted ground
// while loading (no shimmer), the image outline, and a 250 ms fade only for a fresh download.
import {
	type CSSProperties,
	type ReactNode,
	type RefObject,
	useLayoutEffect,
	useRef,
	useState,
} from "react"
import { plateFor, plateLayout, plateSrc } from "../art/plates"
import { cn } from "../cn"
import { Doodle, type DoodleName } from "./Doodle"

export function ImageFrame({
	className,
	style,
	children,
}: {
	className?: string
	style?: CSSProperties
	children: ReactNode
}) {
	return (
		<div
			className={cn(
				"relative shrink-0 overflow-hidden bg-muted",
				"after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:shadow-image-outline",
				className,
			)}
			style={style}
		>
			{children}
		</div>
	)
}

interface FadeImageProps {
	src: string
	alt: string
	onError?: () => void
	/** "lazy" for photos in lists and grids: fetched only as they near the screen. */
	loading?: "lazy" | "eager"
	/** Drawn over the image and faded with it (the plate's drawing). */
	children?: ReactNode
}

/** Covers its frame. Already in the cache at mount: shown at once. Otherwise it fades in over
 * 250 ms ease-out once decoded. Remount (key) it to change the source. */
export function FadeImage({ src, alt, onError, loading, children }: FadeImageProps) {
	const ref = useRef<HTMLImageElement>(null)
	const [phase, setPhase] = useState<"loading" | "cached" | "shown">("loading")
	useLayoutEffect(() => {
		const image = ref.current
		if (image?.complete && image.naturalWidth > 0) setPhase("cached")
	}, [])
	const onLoad = () => {
		const reveal = () => setPhase((p) => (p === "loading" ? "shown" : p))
		ref.current?.decode().then(reveal, reveal)
	}
	return (
		<div
			className={cn(
				"absolute inset-0",
				phase === "loading" ? "opacity-0" : "opacity-100",
				phase !== "cached" && "transition-opacity duration-(--dur-cross-off) ease-out",
			)}
		>
			<img
				ref={ref}
				src={src}
				alt={alt}
				loading={loading}
				decoding="async"
				onLoad={onLoad}
				onError={onError}
				className="size-full object-cover"
			/>
			{children}
		</div>
	)
}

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
			<FadeImage key={plate.id} src={plateSrc(plate, small)} alt={alt}>
				{layout?.drawing && plate.doodle ? (
					<div
						className="absolute top-1/2 left-1/2 -translate-1/2 mix-blend-multiply"
						style={{ width: layout.drawing, height: layout.drawing }}
					>
						<Doodle
							name={plate.doodle as DoodleName}
							look="colour"
							lineWidth={layout.lineWidth}
							className="size-full"
						/>
					</div>
				) : null}
			</FadeImage>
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
