// What narrows a list right now, each with a small ✕, and Clear for all of them (native filterChips). One
// line that scrolls on the phone, from edge to edge; on the desktop it wraps. Nothing while nothing applies.
// What is pressed goes with its filter, so focus moves first: to the one that takes its place, and from the
// last one to the switch over the list, where there is one.
import { useRef } from "react"
import { Icon } from "../icons/Icon"
import { Chip } from "./Chip"

export interface AppliedFiltersProps<Id extends string> {
	filters: readonly { id: Id; label: string }[]
	onRemove(id: Id): void
	onClear(): void
	/** Where focus goes from the last one; the switch over the list otherwise. */
	after?(): HTMLElement | null | undefined
}

export function AppliedFilters<Id extends string>({
	filters,
	onRemove,
	onClear,
	after,
}: AppliedFiltersProps<Id>) {
	const row = useRef<HTMLDivElement>(null)
	if (filters.length === 0) return null
	const leave = (at?: number) => {
		const chips = [...(row.current?.querySelectorAll<HTMLElement>("[data-chip]") ?? [])]
		const next = at === undefined ? undefined : (chips[at + 1] ?? chips[at - 1])
		const over =
			after ??
			(() =>
				row.current?.parentElement?.querySelector<HTMLElement>("[role=tab][aria-selected=true]"))
		;(next ?? over())?.focus({ preventScroll: true })
	}
	return (
		<div
			ref={row}
			className="no-scrollbar flex items-center gap-sm overflow-x-auto max-desktop:-mx-xl max-desktop:px-xl desktop:flex-wrap desktop:overflow-visible"
		>
			{filters.map(({ id, label }, at) => (
				<Chip
					key={id}
					aria-label={`Remove filter ${label}`}
					className="shadow-hairline"
					data-chip=""
					onClick={() => {
						leave(at)
						onRemove(id)
					}}
				>
					{label}
					<Icon name="close" size="xs" className="text-label-secondary" />
				</Chip>
			))}
			<button
				type="button"
				onClick={() => {
					leave()
					onClear()
				}}
				className="press-scale hover-wash min-h-8 shrink-0 rounded-capsule px-sm text-subtitle text-label-primary outline-offset-2 pointer-coarse:min-h-(--touch-target)"
			>
				Clear
			</button>
		</div>
	)
}
