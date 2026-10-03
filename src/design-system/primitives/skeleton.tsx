// Buna loading block: a muted shape with one calm sheen moved by transform (compositor only).
// Static under reduced motion. Hidden from assistive tech: the container carries `aria-busy`.
import type * as React from "react"
import { cn } from "./cn"

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="skeleton"
			aria-hidden
			className={cn(
				"relative isolate overflow-hidden rounded-row bg-muted",
				"after:absolute after:inset-0 after:-translate-x-full after:animate-shimmer",
				"after:bg-linear-to-r after:from-transparent after:via-card/50 after:to-transparent",
				"motion-reduce:after:hidden",
				className,
			)}
			{...props}
		/>
	)
}

export { Skeleton }
