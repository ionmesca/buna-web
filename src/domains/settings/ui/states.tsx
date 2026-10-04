// A Settings read's three faces: a group-shaped skeleton after the 150 ms grace, its error copy
// with Retry, or the content (kept on screen while reconnecting).
import type { ReactNode } from "react"
import type { Loadable } from "@/backend"
import { SkeletonGate, SkeletonRow } from "@/design-system/components/Skeleton"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"

/** A group-shaped skeleton: `rows` muted rows on a card. */
export function GroupSkeleton({ rows = 3 }: { rows?: number }) {
	return (
		<div className="flex flex-col gap-xs rounded-card bg-card p-xs shadow-hairline">
			{Array.from({ length: rows }, (_, index) => (
				// biome-ignore lint/suspicious/noArrayIndexKey: placeholders have no identity
				<SkeletonRow key={index} />
			))}
		</div>
	)
}

/** A read that did not arrive: its copy and a Retry. */
export function LoadError({ message, retry }: { message: string; retry(): void }) {
	return (
		<div
			role="alert"
			className="flex flex-col items-start gap-md rounded-card bg-card p-lg shadow-hairline"
		>
			<p className="text-body text-label-primary text-pretty">{message}</p>
			<Button onClick={retry}>
				<Icon name="retry" />
				Retry
			</Button>
		</div>
	)
}

/** Loading (skeleton after the 150 ms grace), error (copy and Retry), or the content. */
export function Loaded<T>({
	value,
	rows,
	children,
}: {
	value: Loadable<T>
	rows?: number
	children: (data: T) => ReactNode
}) {
	if (value.status === "error")
		return <LoadError message={value.error.message} retry={value.retry} />
	return (
		<SkeletonGate loading={value.status === "loading"} skeleton={<GroupSkeleton rows={rows} />}>
			{/* Groups inside one read keep the section's spacing, whatever wrapper the gate adds. */}
			<div className="flex flex-col gap-xl">
				{value.status === "ready" ? children(value.data) : null}
			</div>
		</SkeletonGate>
	)
}
