// A key hint on a desktop control ("Esc", "T", "→"). Decorative: the control's name says
// the rest. Not drawn on a touch screen, however wide.
import { cn } from "@/design-system/cn"

export function Kbd({ children, onSolid }: { children: string; onSolid?: boolean }) {
	return (
		<kbd
			aria-hidden
			className={cn(
				"inline-grid pointer-coarse:hidden h-5 min-w-5 place-items-center rounded-xs px-1 font-sans font-semibold text-caption",
				onSolid ? "bg-ink-on-solid/18 text-current" : "bg-muted text-label-secondary",
			)}
		>
			{children}
		</kbd>
	)
}
