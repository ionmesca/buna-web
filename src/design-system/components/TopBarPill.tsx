// The one top-right chrome unit (native TopBar.swift, TopBarControlPill): a glass capsule one
// tier shorter than the bottom bar (44 px), holding one to three chrome icon buttons. Solid card
// under reduced transparency (the material-chrome utility does it). The pill never reacts to a
// press; each button answers with its own wash, inset 4 px from the pill's edge.
import { clsx } from "cn/lite"
import { Children, type ReactNode } from "react"

export interface TopBarPillProps {
	/** Names the group ("Shopping actions"). */
	"aria-label": string
	/** One to three `<IconButton register="chrome">`. More belong in the ⋯ drawer. */
	children: ReactNode
	className?: string
}

export const TOP_BAR_PILL_MAX = 3

export function TopBarPill({ "aria-label": label, children, className }: TopBarPillProps) {
	if (import.meta.env.DEV && Children.count(children) > TOP_BAR_PILL_MAX)
		console.error(`TopBarPill holds at most ${TOP_BAR_PILL_MAX} controls; fold the rest into ⋯.`)
	return (
		<fieldset
			aria-label={label}
			className={clsx(
				"material-chrome inline-flex h-(--bar-secondary) min-w-0 items-center rounded-capsule px-xs [--wash-inset:4px]",
				"[box-shadow:var(--shadow-detached),var(--shadow-hairline),var(--shadow-top-light)]",
				className,
			)}
		>
			{children}
		</fieldset>
	)
}
