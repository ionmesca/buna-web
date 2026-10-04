// Preferences: the household's cooking defaults (native PreferencesScreen › Cooking): servings, and
// the longest a weeknight or weekend dinner may take. Never a dinner time (owner ruling 08-30).
// Unset stays "Not set": settings report, never invent.
import { useRunAction } from "@/actions"
import { SegmentedTabs } from "@/design-system/components/SegmentedTabs"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuTrigger,
} from "@/design-system/primitives/dropdown-menu"
import { type Preferences, usePreferences } from "../data"
import { ControlRow, Group, Lede, Row } from "./parts"
import { Loaded } from "./states"

const WEEKNIGHT = [30, 45, 60, 75, 90]
const WEEKEND = [45, 60, 90, 120, 150, 180]
const SERVINGS = { min: 1, max: 20, start: 2 }
const NOT_SET = "Not set"

function Servings({ value }: { value: number | null }) {
	const { run } = useRunAction("update_household")
	const set = (next: number) => void run({ defaultServings: next })
	const current = value ?? SERVINGS.start
	return (
		<fieldset
			className="flex shrink-0 items-center rounded-row bg-muted"
			aria-label="Default servings"
		>
			<Button
				variant="quiet"
				size="icon"
				aria-label="Fewer servings"
				disabled={value !== null && value <= SERVINGS.min}
				onClick={() => set(value === null ? current : current - 1)}
			>
				<Icon name="minus" size="sm" />
			</Button>
			<span
				aria-live="polite"
				className="tabular min-w-12 text-center text-body text-label-primary"
			>
				{value ?? NOT_SET}
			</span>
			<Button
				variant="quiet"
				size="icon"
				aria-label="More servings"
				disabled={value !== null && value >= SERVINGS.max}
				onClick={() => set(value === null ? current : current + 1)}
			>
				<Icon name="add" size="sm" />
			</Button>
		</fieldset>
	)
}

function MinutesPicker({
	label,
	field,
	options,
	value,
}: {
	label: string
	field: "weeknightMaxMinutes" | "weekendMaxMinutes"
	options: number[]
	value: number | null
}) {
	const { run } = useRunAction("update_household")
	const shown = value === null ? NOT_SET : `${value} min`
	return (
		<DropdownMenu>
			<DropdownMenuTrigger
				render={<Button variant="quiet" size="sm" aria-label={`${label}, ${shown}`} />}
			>
				<span className="tabular">{shown}</span>
				<Icon name="chevronUpDown" size="sm" />
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end">
				<DropdownMenuRadioGroup
					value={value === null ? "" : String(value)}
					onValueChange={(next) => void run({ schedule: { [field]: Number(next) } })}
				>
					{options.map((minutes) => (
						<DropdownMenuRadioItem key={minutes} value={String(minutes)}>
							{minutes} min
						</DropdownMenuRadioItem>
					))}
				</DropdownMenuRadioGroup>
			</DropdownMenuContent>
		</DropdownMenu>
	)
}

const HOUSEHOLD_UNITS = [
	{ value: "metric", label: "Metric (g/ml)" },
	{ value: "us", label: "US (oz, fl oz)" },
] as const

function HouseholdUnits({ value }: { value: Preferences["measurementSystem"] }) {
	const { run } = useRunAction("set_measurement_system")
	return (
		<Group
			label="Units"
			footer="Where every device starts. Each device can still pick its own under General."
		>
			<ControlRow
				title="Household units"
				detail={value ? undefined : "Not set. Pick one and every amount follows it."}
				control={
					<SegmentedTabs
						variant="segmented"
						aria-label="Household units"
						items={HOUSEHOLD_UNITS}
						value={value ?? ""}
						onValueChange={(measurementSystem) => void run({ measurementSystem })}
						className="w-full desktop:w-auto"
					/>
				}
			/>
		</Group>
	)
}

function Cooking({ stored }: { stored: Preferences }) {
	return (
		<Group label="Cooking" footer="Shared with everyone in your household.">
			<Row title="Default servings" trailing={<Servings value={stored.servings} />} />
			<Row
				title="Weeknight max"
				trailing={
					<MinutesPicker
						label="Weeknight max"
						field="weeknightMaxMinutes"
						options={WEEKNIGHT}
						value={stored.weeknightMaxMinutes}
					/>
				}
			/>
			<Row
				title="Weekend max"
				trailing={
					<MinutesPicker
						label="Weekend max"
						field="weekendMaxMinutes"
						options={WEEKEND}
						value={stored.weekendMaxMinutes}
					/>
				}
			/>
		</Group>
	)
}

export function PreferencesSection() {
	const preferences = usePreferences()
	return (
		<>
			<Lede>How your household cooks, so plans fit your evenings.</Lede>
			<Loaded value={preferences} rows={3}>
				{(stored) =>
					stored ? (
						<>
							<Cooking stored={stored} />
							<HouseholdUnits value={stored.measurementSystem} />
						</>
					) : (
						<Lede>This account has no household.</Lede>
					)
				}
			</Loaded>
		</>
	)
}
