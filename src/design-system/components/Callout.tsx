// A note in the page's flow that something just happened or needs a choice: a title, a line or two,
// the caller's actions, an optional footnote, and an optional still-life photo (a PhotoBand) edge to
// edge on top, whose object stands out over the callout's top edge. Two tones: plain (a card) for
// a choice, success (tinted) for something that went right. Its actions take `calloutAction(tone)`
// so a button reads on the tint: a card chip on success, the ordinary fill on a card. It never
// floats and never times out; for a passing word use the Toast or AckBar instead.
import type { ReactNode } from "react"
import { cn } from "../cn"
import { buttonVariants } from "../primitives/button"
import { PhotoBand, type PhotoBandName, photoRise } from "./PhotoBand"

export type CalloutTone = "plain" | "success"

export interface CalloutProps {
	tone?: CalloutTone
	title: string
	/** The id the title carries, so the callout can be named by it (`aria-labelledby`). */
	titleId?: string
	/** The line or two under the title. */
	children?: ReactNode
	/** The caller's buttons or links, styled with `calloutAction(tone)`. Stack on a phone. */
	actions?: ReactNode
	/** Small print under the actions (what a choice includes, how long it lasts). */
	footnote?: ReactNode
	/** A still-life photo above the words, edge to edge; its object stands out over the top edge. */
	picture?: PhotoBandName
	/** "status" when it reports a result as it appears; a region (named by the title) otherwise. */
	role?: "status"
	className?: string
}

const FACE: Record<CalloutTone, string> = {
	plain: "bg-card shadow-[var(--shadow-hairline),var(--shadow-top-light)]",
	success: "bg-success-surface",
}

const TITLE: Record<CalloutTone, string> = {
	plain: "text-label-primary",
	success: "text-success-ink",
}

/** A button or link inside a callout of this tone: it has to read on the callout's own ground. */
export function calloutAction(tone: CalloutTone = "plain"): string {
	return cn(
		buttonVariants({ size: "sm" }),
		"whitespace-normal py-xs",
		tone === "success" && "bg-card shadow-[var(--shadow-hairline)]",
	)
}

/** The quiet way out beside the actions ("Not now"), the same on every tone. */
export const calloutDismiss = buttonVariants({ size: "sm", variant: "quiet" })

export function Callout({
	tone = "plain",
	title,
	titleId,
	children,
	actions,
	footnote,
	picture,
	role,
	className,
}: CalloutProps) {
	return (
		<section
			role={role}
			aria-labelledby={role ? undefined : titleId}
			className={cn("relative flex flex-col rounded-card", FACE[tone], className)}
			// Room above for what stands out of the photo, so it never runs into what comes before.
			style={picture ? { marginTop: photoRise(picture) } : undefined}
		>
			{picture ? <PhotoBand name={picture} standsOut /> : null}
			<div className="flex flex-col items-start gap-md p-lg">
				<div className="flex flex-col gap-xs">
					<h3 id={titleId} className={cn("text-row-title", TITLE[tone])}>
						{title}
					</h3>
					{children ? (
						<div className="text-subtitle text-label-primary text-pretty">{children}</div>
					) : null}
				</div>
				{actions ? (
					<div className="flex w-full flex-col items-stretch gap-sm desktop:flex-row desktop:flex-wrap desktop:items-center">
						{actions}
					</div>
				) : null}
				{footnote ? <div className="text-footnote text-label-secondary">{footnote}</div> : null}
			</div>
		</section>
	)
}
