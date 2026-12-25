// How a desktop Read page stands (the phone stacks the same parts in PhonePage). Two columns from the
// top once the page is 740 px wide: title, facts and ingredients on the left; the picture, steps and
// the rest on the right, so the picture never sets how far the ingredients are from the title. The
// ingredients stay beside the steps, and scroll by themselves when they are taller than the window.
// Narrower (a pane beside a list) it is one column in the phone's order, the picture first.
import type { ReactNode } from "react"
import { cn } from "@/design-system/cn"
import { ScrollBar } from "@/design-system/components/ScrollBar"

export interface ReadColumnsProps {
	hero: ReactNode
	header: ReactNode
	/** Leave out (not an empty element) when the recipe has none: every part here takes a gap. */
	ingredients?: ReactNode
	children: ReactNode
	/** A pane's own scroll starts under the screen's header; a page's starts at the window's top. */
	pane?: boolean
}

export function ReadColumns({ hero, header, ingredients, children, pane }: ReadColumnsProps) {
	return (
		<div
			className={cn(
				"flex flex-col gap-xxl @min-[740px]/read:grid @min-[740px]/read:gap-x-10 @min-[1000px]/read:gap-x-12",
				"@min-[740px]/read:grid-cols-[clamp(320px,32cqw,340px)_minmax(0,1fr)]",
			)}
		>
			{/* The title's capitals, not its line box, stand level with the top of the picture. The column
			    runs on through the page's foot, so the ingredients reach the window's edge to the end. */}
			<div className="contents min-w-0 flex-col gap-xxl @min-[740px]/read:-mt-[6px] @min-[740px]/read:-mb-[72px] @min-[740px]/read:flex @min-[1000px]/read:-mb-24">
				{header}
				{ingredients ? (
					<div
						className={cn(
							// From the bar's line to the window's edge: rows are never cut in open space. The
							// padding is room for a row's wash, a focus ring and the gap under the bar.
							"@min-[740px]/read:sticky @min-[740px]/read:top-(--header-height) @min-[740px]/read:flex @min-[740px]/read:flex-col",
							"@min-[740px]/read:-mx-sm @min-[740px]/read:-mt-lg",
							pane
								? "@min-[740px]/read:max-h-[calc(100dvh-var(--header-height)*2)]"
								: "@min-[740px]/read:max-h-[calc(100dvh-var(--header-height))]",
						)}
					>
						<div className="@min-[740px]/read:min-h-0 @min-[740px]/read:overflow-y-auto @min-[740px]/read:px-sm @min-[740px]/read:pt-lg @min-[740px]/read:pb-xxl">
							{ingredients}
						</div>
						<ScrollBar along="column" />
					</div>
				) : null}
			</div>
			<div className="contents min-w-0 flex-col gap-xxl @min-[740px]/read:flex">
				<div className="order-first @min-[740px]/read:order-none">{hero}</div>
				{children}
			</div>
		</div>
	)
}
