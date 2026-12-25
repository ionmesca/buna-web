// A Settings read's three faces: a group-shaped skeleton after the 150 ms grace, its error copy
// with Retry, or the content (kept on screen while reconnecting).
import type { ReactNode } from "react"
import type { Loadable } from "@/backend"
import { cn } from "@/design-system/cn"
import { SkeletonBlock, SkeletonGate, SkeletonRow } from "@/design-system/components/Skeleton"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import { Group, Row } from "./parts"

export interface GroupSkeletonProps {
	/** The heading the group will have, there from the start. */
	label?: string
	rows?: number
	/** Rows that open with a person. */
	people?: boolean
	/** Lines of detail under each title. */
	lines?: number
	/** The first row holds a control, a touch target tall on a phone. */
	control?: boolean
}

/** A bar in the line box of the words it stands for. */
const bar = (width: string, key?: number) => (
	<span key={key} className="flex h-lh items-center">
		<SkeletonBlock className={cn("h-md", width)} />
	</span>
)

/** The group that is coming: its heading, and as many rows, as tall. */
export function GroupSkeleton({ label, rows = 1, people, lines = 0, control }: GroupSkeletonProps) {
	return (
		<Group label={label}>
			{Array.from({ length: rows }, (_, index) =>
				people ? (
					// biome-ignore lint/suspicious/noArrayIndexKey: placeholders have no identity
					<SkeletonRow key={index} className="min-h-16 px-lg" />
				) : (
					<Row
						// biome-ignore lint/suspicious/noArrayIndexKey: placeholders have no identity
						key={index}
						title={bar("w-2/5")}
						detail={
							lines > 0 ? Array.from({ length: lines }, (_, line) => bar("w-3/5", line)) : undefined
						}
						className={cn(control && index === 0 && "min-h-15 desktop:min-h-13")}
					/>
				),
			)}
		</Group>
	)
}

/** A read that did not arrive: its copy and a Retry. */
export function LoadError({ message, retry }: { message: string; retry(): void }) {
	return (
		<div role="alert" className="card-surface flex flex-col items-start gap-md p-lg">
			<p className="text-body text-label-primary text-pretty">{message}</p>
			<Button onClick={retry}>
				<Icon name="retry" />
				Retry
			</Button>
		</div>
	)
}

/** Loading, error (copy and Retry), or the content. The skeleton holds its room from the first frame,
 *  so nothing below it moves, and shows once the 150 ms grace is over. */
export function Loaded<T>({
	value,
	children,
	...shape
}: GroupSkeletonProps & {
	value: Loadable<T>
	children: (data: T) => ReactNode
}) {
	if (value.status === "error")
		return <LoadError message={value.error.message} retry={value.retry} />
	return (
		<SkeletonGate
			immediate
			loading={value.status === "loading"}
			skeleton={
				<div className="transition-opacity delay-(--dur-skeleton-grace) duration-(--dur-color) ease-out starting:opacity-0">
					<GroupSkeleton {...shape} />
				</div>
			}
		>
			{/* Groups inside one read keep the section's spacing, whatever wrapper the gate adds. */}
			<div className="flex flex-col gap-xl">
				{value.status === "ready" ? children(value.data) : null}
			</div>
		</SkeletonGate>
	)
}
