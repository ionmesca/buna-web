// The image frame every picture shares (dishes, tags, ingredients, people): the muted ground, the
// image outline, and one way of arriving: the loading shimmer once the grace has passed, then a
// 250 ms fade. A picture already in the cache shows at once, with neither. Apart from DishPlate, so
// that a photo in the shell does not bring the plates' drawings into the first download.
import { type CSSProperties, type ReactNode, useLayoutEffect, useRef, useState } from "react"
import { cn } from "../cn"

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

/** For the picture of a card that has no ground of its own: a pointer over the card (`group/card`)
 *  lays the wash over the picture, on the frame's own overlay. */
export const PHOTO_WASH =
	"after:transition-[background-color] after:duration-(--dur-hover) after:ease-out group-hover/card:after:bg-fill-press"

interface FadeImageProps {
	src: string
	alt: string
	onError?: () => void
	/** "lazy" for photos in lists and grids: fetched only as they near the screen. "eager" for those a
	 *  page opens with: fetched also while it waits hidden (shell/kept.tsx). */
	loading?: "lazy" | "eager"
	/** What stands in the frame until the picture covers it. The shimmer unless told otherwise. */
	waiting?: ReactNode
	/** For a picture on someone else's server, which need not hear where it is shown. */
	referrerPolicy?: "no-referrer"
	/** A mostly white or cream picture (a plate, an ingredient): dimmed in dark, untouched in light.
	 *  Never a photo of a dish. */
	pale?: boolean
	/** Drawn over the image and faded with it (the plate's drawing). */
	children?: ReactNode
}

/** Laid over a pale picture, drawing and all. Clear in light. */
export const PALE_DIM = (
	<span aria-hidden="true" className="absolute inset-0 bg-picture-dim mix-blend-multiply" />
)

/** The loading sheen of an image frame. CSS alone: it holds back for the grace, then fades in. Off
 *  screen (`content-visibility`) nothing runs, so a long grid of pictures yet to come costs none. */
const SHIMMER = (
	<span
		aria-hidden="true"
		data-shimmer=""
		className="shimmer absolute inset-0 [content-visibility:auto] transition-opacity delay-(--dur-skeleton-grace) duration-(--dur-color) ease-out starting:opacity-0"
	/>
)

/** A picture that fails while its page waits hidden (shell/kept.tsx) is only missed: `miss` says so, and
 *  it is asked for again as the page shows, when the connection may be back. */
function useTries() {
	const [tries, setTries] = useState(0)
	const seen = useRef(false)
	const missed = useRef(false)
	useLayoutEffect(() => {
		seen.current = true
		if (missed.current) setTries((n) => n + 1)
		missed.current = false
		return () => {
			seen.current = false
		}
	}, [])
	const miss = () => {
		missed.current = !seen.current
		return missed.current
	}
	return { tries, miss }
}

/** Covers its frame. Already in the cache at mount: shown at once. Otherwise it fades in over
 * 250 ms ease-out once decoded, over what was waiting. One that fails leaves the frame's plain ground. Remount (key) it to change the source. */
export function FadeImage({
	src,
	alt,
	onError,
	loading,
	waiting = SHIMMER,
	referrerPolicy,
	pale,
	children,
}: FadeImageProps) {
	const ref = useRef<HTMLImageElement>(null)
	const [phase, setPhase] = useState<"loading" | "arriving" | "settled" | "failed">("loading")
	const { tries, miss } = useTries()
	useLayoutEffect(() => {
		const image = ref.current
		if (image?.complete && image.naturalWidth > 0) setPhase("settled")
	}, [])
	const onLoad = () => {
		const reveal = () => setPhase((p) => (p === "loading" ? "arriving" : p))
		ref.current?.decode().then(reveal, reveal)
	}
	// Nothing is on its way any more, so the sheen goes; a caller's own stand-in stays.
	const fail = () => {
		if (miss()) return
		setPhase("failed")
		onError?.()
	}
	const shown = phase === "arriving" || phase === "settled"
	return (
		<>
			{phase === "settled" || (phase === "failed" && waiting === SHIMMER) ? null : (
				// It leaves as the picture comes, or it would show through a cut-out until the end.
				<span
					className={cn(
						"absolute inset-0 transition-opacity duration-(--dur-cross-off) ease-out",
						shown && waiting !== SHIMMER && "opacity-0",
					)}
				>
					{waiting}
				</span>
			)}
			<div
				className={cn(
					"absolute inset-0",
					shown ? "opacity-100" : "opacity-0",
					phase !== "settled" && "transition-opacity duration-(--dur-cross-off) ease-out",
				)}
				onTransitionEnd={() => setPhase((p) => (p === "arriving" ? "settled" : p))}
			>
				<img
					key={tries}
					ref={ref}
					// Before src, which starts the request.
					referrerPolicy={referrerPolicy}
					src={src}
					alt={alt}
					loading={loading}
					// One fetched ahead is drawn with the page it is on, not a moment after it.
					decoding={loading === "eager" ? "sync" : "async"}
					onLoad={onLoad}
					onError={fail}
					className="size-full object-cover"
				/>
				{children}
				{pale ? PALE_DIM : null}
			</div>
		</>
	)
}
