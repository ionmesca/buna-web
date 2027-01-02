// The one chip (native choiceChip, optionChip, chips): a word-sized capsule on the neutral ground.
// Chosen is the solid green with white ink, everywhere. A chip that is a choice passes `selected`
// (it is a toggle, `aria-pressed`); one that opens or adds something leaves it out.
import type { ComponentProps, ReactNode } from "react"
import { cn } from "../cn"

export interface ChipProps extends ComponentProps<"button"> {
	selected?: boolean
	/** md: rows of filters and dates, 32 px with a mouse. lg: a form's own question, always 44 px. */
	size?: "md" | "lg"
	/** What it starts with: a small picture or drawing, 28 px (24 with a mouse), whatever its own size. */
	mark?: ReactNode
	children: ReactNode
}

const SIZE = {
	md: "min-h-(--touch-target) px-md text-subtitle font-medium pointer-fine:min-h-8",
	lg: "min-h-(--touch-target) px-lg text-body",
} as const

export function Chip({
	selected,
	size = "md",
	mark,
	className,
	type = "button",
	children,
	...rest
}: ChipProps) {
	return (
		<button
			type={type}
			aria-pressed={selected}
			className={cn(
				"press-scale inline-flex shrink-0 items-center gap-xs whitespace-nowrap rounded-capsule outline-offset-2",
				SIZE[size],
				mark && "gap-sm pl-sm pointer-fine:gap-1.5 pointer-fine:pl-1.5",
				selected
					? "bg-selection-solid text-selection-on-solid"
					: "hover-wash bg-muted text-label-primary aria-disabled:text-label-secondary",
				className,
			)}
			{...rest}
		>
			{mark ? (
				<span
					aria-hidden="true"
					className={cn(
						"relative grid size-7 shrink-0 place-items-center pointer-fine:size-6",
						!selected && "text-label-secondary",
					)}
				>
					{mark}
				</span>
			) : null}
			{mark ? (
				// Beside a picture a long name takes a second line before it is cut.
				<span className="line-clamp-2 text-left leading-tight whitespace-normal">{children}</span>
			) : (
				children
			)}
		</button>
	)
}
