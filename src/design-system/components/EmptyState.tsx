// The one empty-state composition (native EmptyState.swift): a still life or glyph, a title, an
// optional teaching line, an optional action. Empties teach the interface: they name the agent's
// role instead of a dead "Nothing here". The words are there at once on route entry (an instant room
// switch must not lag behind a fade); only the picture settles, once. `reveal` is for a list that
// just emptied in place: words and picture rise in together, opacity + var(--rise) over 200 ms
// ease-out (a plain fade under reduced motion).
import type { ReactNode } from "react"
import { useDrawOn } from "../art/draw-on"
import { cn } from "../cn"
import { Icon, type IconName } from "../icons/Icon"
import { StillLife, type StillLifeName } from "./StillLife"

export interface EmptyStateProps {
	/** The picture. One per meaning: see art/still-lifes.ts for which says what. */
	art?: StillLifeName
	/** A glyph alone, for settings and gates. With `art`, what shows if its photos can't load. */
	icon?: IconName
	/** The picture at 200 px instead of 160, where the page has nothing else on it. */
	large?: boolean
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
	icon,
	large = false,
	title,
	message,
	action,
	reveal = false,
	className,
}: EmptyStateProps) {
	const shown = useDrawOn(reveal)
	// Native draws the glyph at 32 pt: the icon's 1.3 em box on a 32 / 1.3 px font.
	const glyph = icon ? (
		<span className="text-[calc(32px/1.3)] text-label-secondary">
			<Icon name={icon} />
		</span>
	) : null
	return (
		<div
			className={cn(
				"flex flex-col items-center px-xl pt-20 text-center",
				reveal && "transition-[opacity,translate] duration-(--dur-color) ease-out",
				shown ? "translate-y-0 opacity-100" : "translate-y-(--rise) opacity-0",
				className,
			)}
		>
			<div className="flex flex-col items-center gap-sm">
				{art ? (
					<StillLife
						key={art}
						name={art}
						fallback={glyph}
						className={cn("mb-sm", large && "w-50")}
					/>
				) : (
					glyph
				)}
				<p className="text-row-title text-label-primary">{title}</p>
				{message ? (
					<p className="max-w-[34ch] text-balance text-subtitle text-label-secondary">{message}</p>
				) : null}
			</div>
			{action ? <div className="pt-xl">{action}</div> : null}
		</div>
	)
}
