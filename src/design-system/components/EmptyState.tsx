// The one empty-state composition (native EmptyState.swift): a picture or glyph, a title, an
// optional teaching line, an optional action. Empties teach the interface: they name the agent's
// role instead of a dead "Nothing here". The words are there at once on route entry (an instant room
// switch must not lag behind a fade); only the picture moves, once. `reveal` is for a list that
// just emptied in place: words and picture rise in together, opacity + var(--rise) over 200 ms
// ease-out (a plain fade under reduced motion).
import type { ReactNode } from "react"
import { useDrawOn } from "../art/draw-on"
import { cn } from "../cn"
import type { IconName } from "../icons/Icon"
import { PhotoBand, type PhotoBandName } from "./PhotoBand"
import { StateGlyph, StillLife, type StillLifeName } from "./StillLife"

export interface EmptyStateProps {
	/** The picture. One per meaning: see art/still-lifes.ts and art/food-scenes.ts for which says what. */
	art?: StillLifeName
	/**
	 * A whole photo over the words, as wide as this block, for a moment. `art` stands in for it when it
	 * can't load. The caller lets the block reach the edges of its page or sheet.
	 */
	photo?: PhotoBandName
	/** A picture of the caller's own instead: one thing on the light b (OnTheB). */
	picture?: ReactNode
	/** A glyph instead of a picture, for settings and gates. */
	icon?: IconName
	/** The title is the page's own heading: a page with no other. */
	heading?: boolean
	title: string
	/** The teaching line. Omit it where the title is self-evident. */
	message?: string
	/** The caller's control, below the words (it keeps its own focus stop). */
	action?: ReactNode
	/** Rise in once on mount: the list just emptied in place. */
	reveal?: boolean
	className?: string
}

export function EmptyState({
	art,
	photo,
	picture,
	icon,
	heading = false,
	title,
	message,
	action,
	reveal = false,
	className,
}: EmptyStateProps) {
	const shown = useDrawOn(reveal)
	const Title = heading ? "h1" : "p"
	return (
		<div
			className={cn(
				"flex flex-col items-center px-xl pt-20 text-center",
				reveal && "transition-[opacity,translate] duration-(--dur-color) ease-out",
				shown ? "translate-y-0 opacity-100" : "translate-y-(--rise) opacity-0",
				className,
			)}
		>
			<div className="flex w-full flex-col items-center gap-sm">
				{photo ? (
					<PhotoBand
						name={photo}
						fallback={art ? <StillLife name={art} /> : null}
						className="mb-sm w-[calc(100%+2*var(--spacing-xl))]"
					/>
				) : art ? (
					<StillLife name={art} className="mb-sm" />
				) : picture ? (
					<span className="mb-md">{picture}</span>
				) : icon ? (
					<StateGlyph name={icon} />
				) : null}
				<Title className="text-row-title text-label-primary">{title}</Title>
				{message ? (
					<p className="max-w-[34ch] text-balance text-subtitle text-label-secondary">{message}</p>
				) : null}
			</div>
			{action ? <div className="pt-xl">{action}</div> : null}
		</div>
	)
}
