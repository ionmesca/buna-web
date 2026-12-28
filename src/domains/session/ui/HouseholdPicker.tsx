// The household an app or tool gets. Its name is drawn as text with the real select laid over it, so
// the closed menu is as wide as the household it shows and not as its longest one.
import type { HouseholdSummary } from "@/backend/schemas/session"
import { Icon } from "@/design-system/icons/Icon"

export function HouseholdPicker({
	households,
	household,
	onChange,
}: {
	households: readonly HouseholdSummary[]
	household: HouseholdSummary | undefined
	onChange(householdId: string): void
}) {
	if (households.length < 2)
		return <div className="wrap-anywhere text-row-title">{household?.name}</div>
	return (
		<span className="relative inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-chip wrap-anywhere text-row-title has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus-ring">
			{household?.name}
			<Icon name="chevronDown" size="sm" className="shrink-0" />
			<select
				aria-label="Household"
				value={household?.householdId}
				onChange={(event) => onChange(event.target.value)}
				className="absolute -inset-1.5 w-[calc(100%+12px)] cursor-pointer opacity-0"
			>
				{households.map((candidate) => (
					<option key={candidate.householdId} value={candidate.householdId}>
						{candidate.name}
					</option>
				))}
			</select>
		</span>
	)
}
