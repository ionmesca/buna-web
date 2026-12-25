// The one top-right chrome unit (native TopBar.swift, TopBarControlPill): a glass capsule one
// tier shorter than the bottom bar (44 px), holding one to three chrome icon buttons. Solid card
// under reduced transparency (the material-chrome utility does it). The pill never reacts to a
// press; each button answers with its own wash, inset 4 px from the pill's edge.

import { Children, type ReactNode } from "react"
import { cn } from "../cn"

export interface TopBarPillProps {
	/** Names the group ("Shopping actions"). */
	"aria-label": string
	/** One to three `<IconButton register="chrome">`. More belong in the ⋯ drawer. */
	children?: ReactNode
	/** The account door that ends the pill: a full-height disc, flush with the pill's own cap. With
	 *  no buttons before it, the pill is the disc. */
	end?: ReactNode
	className?: string
}

export const TOP_BAR_PILL_MAX = 3

export function TopBarPill({ "aria-label": label, children, end, className }: TopBarPillProps) {
	if (import.meta.env.DEV && Children.count(children) > TOP_BAR_PILL_MAX)
		console.error(`TopBarPill holds at most ${TOP_BAR_PILL_MAX} controls; fold the rest into ⋯.`)
	return (
		<fieldset
			aria-label={label}
			className={cn(
				"material-chrome inline-flex h-(--bar-secondary) min-w-0 items-center rounded-capsule [--wash-inset:4px]",
				"[box-shadow:var(--shadow-detached),var(--shadow-hairline),var(--shadow-top-light)]",
				className,
			)}
		>
			{/* The disc fills its slot edge to edge, so the last button keeps the clear space two buttons
			    would have between them. */}
			<div className={cn("flex min-w-0 items-center ps-xs empty:hidden", end ? "pe-2.5" : "pe-xs")}>
				{children}
			</div>
			{end}
		</fieldset>
	)
}
