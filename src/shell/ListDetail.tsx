// The main panel's list and detail (ADR 0014). From 1000 px of main the detail sits beside the list;
// narrower, an open detail takes the panel and the list waits behind it, scroll and all. The
// screen's route decides what the detail is.
import type { ReactNode } from "react"
import { cn } from "@/design-system/cn"
import { ScrollBar } from "@/design-system/components/ScrollBar"

export function ListDetail({ detail, children }: { detail?: ReactNode; children: ReactNode }) {
	return (
		<div
			className={cn(
				detail &&
					"@min-[1000px]/main:grid @min-[1000px]/main:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]",
			)}
		>
			<div className={cn("min-w-0", detail ? "@max-[999px]/main:hidden" : undefined)}>
				{children}
			</div>
			{detail ? (
				<div
					data-slot="detail"
					className={cn(
						"min-w-0",
						// The desktop frame's main scrolls under a sticky header: the detail keeps its own
						// scroll below it, so its own sticky bar never slides under the screen's.
						"in-data-[frame=desktop]:sticky in-data-[frame=desktop]:top-(--header-height) in-data-[frame=desktop]:flex in-data-[frame=desktop]:h-[calc(100dvh-var(--header-height))] in-data-[frame=desktop]:flex-col",
						"@min-[1000px]/main:shadow-[inset_var(--hairline)_0_0_var(--color-separator)]",
					)}
				>
					<div className="min-w-0 in-data-[frame=desktop]:min-h-0 in-data-[frame=desktop]:flex-1 in-data-[frame=desktop]:overflow-y-auto">
						{detail}
					</div>
					<ScrollBar along="column" />
				</div>
			) : null}
		</div>
	)
}
