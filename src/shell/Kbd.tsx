import { cn } from "@/design-system/cn"
import { keyCaps } from "./keys"

/** A shortcut's keys as small caps (⌘ K). Decorative next to a label that already names the act. */
export function Kbd({ shortcut, className }: { shortcut: string; className?: string }) {
	return (
		<span className={cn("inline-flex shrink-0 gap-[3px]", className)} aria-hidden="true">
			{keyCaps(shortcut).map((cap) => (
				<kbd
					key={cap}
					className="grid h-5 min-w-5 place-items-center rounded-[5px] bg-muted px-[5px] font-sans text-micro text-label-secondary shadow-hairline"
				>
					{cap}
				</kbd>
			))}
		</span>
	)
}
