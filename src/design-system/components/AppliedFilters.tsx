// What narrows a list right now, each with a small ✕, and Clear for all of them (native filterChips). One
// line that scrolls on the phone, from edge to edge; on the desktop it wraps. Nothing while nothing applies.
import { Icon } from "../icons/Icon"
import { Chip } from "./Chip"

export interface AppliedFiltersProps<Id extends string> {
	filters: readonly { id: Id; label: string }[]
	onRemove(id: Id): void
	onClear(): void
}

export function AppliedFilters<Id extends string>({
	filters,
	onRemove,
	onClear,
}: AppliedFiltersProps<Id>) {
	if (filters.length === 0) return null
	return (
		<div className="no-scrollbar flex items-center gap-sm overflow-x-auto max-desktop:-mx-xl max-desktop:px-xl desktop:flex-wrap desktop:overflow-visible">
			{filters.map(({ id, label }) => (
				<Chip
					key={id}
					aria-label={`Remove filter ${label}`}
					className="shadow-hairline"
					onClick={() => onRemove(id)}
				>
					{label}
					<Icon name="close" size="xs" className="text-label-secondary" />
				</Chip>
			))}
			<button
				type="button"
				onClick={onClear}
				className="press-scale hover-wash min-h-8 shrink-0 rounded-capsule px-sm text-subtitle text-label-primary outline-offset-2 pointer-coarse:min-h-(--touch-target)"
			>
				Clear
			</button>
		</div>
	)
}
