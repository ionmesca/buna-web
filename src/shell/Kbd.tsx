import { cn } from "@/design-system/cn"
import { keyCaps } from "./keys"

const SPOKEN: Record<string, string> = {
	"⌘": "Command",
	"?": "Question mark",
	"1–4": "1 to 4",
	"↓": "Down",
}

/** A shortcut's keys as small caps (⌘ K). Decorative next to a label that already names the act;
 *  `spoken` also reads the keys out (the Shortcuts sheet, where the keys are the content). */
export function Kbd({
	shortcut,
	spoken = false,
	className,
}: {
	shortcut: string
	spoken?: boolean
	className?: string
}) {
	const caps = keyCaps(shortcut)
	return (
		<>
			<span className={cn("inline-flex shrink-0 gap-[3px]", className)} aria-hidden="true">
				{caps.map((cap) => (
					<kbd
						key={cap}
						className="grid h-5 min-w-5 place-items-center rounded-[5px] bg-card px-[5px] font-sans text-micro text-label-secondary shadow-hairline"
					>
						{cap}
					</kbd>
				))}
			</span>
			{spoken ? (
				<span className="sr-only">{caps.map((cap) => SPOKEN[cap] ?? cap).join(" ")}</span>
			) : null}
		</>
	)
}
