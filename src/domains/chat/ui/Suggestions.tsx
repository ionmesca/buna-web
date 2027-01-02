// What can be asked here, each a whole question one tap away.
import { type MouseEvent, useRef } from "react"
import { cn } from "@/design-system/cn"
import { Icon, type IconName } from "@/design-system/icons/Icon"

export interface Suggestion {
	id: string
	says: string
	icon: IconName
}

/** The second tap of a double tap comes within this: it is not another question. */
const DOUBLE_TAP_MS = 500

export function Suggestions({
	asks,
	onPick,
	className,
}: {
	asks: readonly Suggestion[]
	onPick(id: string): void
	className?: string
}) {
	const before = useRef(Number.NEGATIVE_INFINITY)
	const pick = (event: MouseEvent, id: string) => {
		const again = event.timeStamp - before.current < DOUBLE_TAP_MS
		before.current = event.timeStamp
		if (!again) onPick(id)
	}
	return (
		<ul aria-label="Suggestions" className={cn("flex w-full flex-col gap-sm", className)}>
			{asks.map(({ id, says, icon }) => (
				<li key={id}>
					<button
						type="button"
						onClick={(event) => pick(event, id)}
						className="card-surface press-scale hover-wash flex min-h-(--touch-target) w-full items-center gap-sm px-lg py-sm text-left text-subtitle text-label-primary"
					>
						<Icon name={icon} size="sm" className="shrink-0 text-label-secondary" />
						<span className="flex-1">{says}</span>
					</button>
				</li>
			))}
		</ul>
	)
}
