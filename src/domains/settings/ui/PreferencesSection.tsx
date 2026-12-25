// Preferences: the household's cooking defaults (native PreferencesScreen › Cooking): servings, and
// the longest a weeknight or weekend dinner may take. Never a dinner time (owner ruling 08-30).
// Unset stays "Not set": settings report, never invent.
import { useRunAction } from "@/actions"
import { cn } from "@/design-system/cn"
import { AdaptiveMenu } from "@/design-system/components/AdaptiveMenu"
import { SegmentedTabs } from "@/design-system/components/SegmentedTabs"
import { ServingsStepper } from "@/design-system/components/ServingsStepper"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import { type Preferences, usePreferences } from "../data"
import { ControlRow, Group, Lede, Row } from "./parts"
import { Loaded } from "./states"

const WEEKNIGHT = [30, 45, 60, 75, 90]
const WEEKEND = [45, 60, 90, 120, 150, 180]
const SERVINGS = { min: 1, max: 20, start: 4 }
const NOT_SET = "Not set"

/** Nothing chosen yet: − has nothing to lower, and the first + starts at four, native's seed. */
function Servings({ value }: { value: number | null }) {
	const { run } = useRunAction("update_household")
	return (
		<ServingsStepper
			aria-label="Default servings"
			fewer={value !== null && value > SERVINGS.min}
			more={value === null || value < SERVINGS.max}
			onStep={(delta) =>
				void run({ defaultServings: value === null ? SERVINGS.start : value + delta })
			}
			className="bg-transparent shadow-hairline"
		>
			{/* Wide enough for the words, so the first number moves nothing. */}
			<output
				aria-live="polite"
				className={cn(
					"tabular w-16 text-center",
					value === null ? "text-body text-placeholder" : "text-row-title text-label-primary",
				)}
			>
				{value ?? NOT_SET}
			</output>
		</ServingsStepper>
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
	const rows = options.map((minutes) => ({
		label: `${minutes} min`,
		selected: minutes === value,
		onSelect: () => void run({ schedule: { [field]: minutes } }),
	}))
	return (
		<AdaptiveMenu
			label={label}
			align="end"
			sections={[{ rows }]}
			trigger={
				<Button
					variant="row"
					aria-label={`${label}, ${shown}`}
					className="min-h-13 gap-sm text-start text-body whitespace-normal"
				>
					<span className="min-w-0 flex-1">{label}</span>
					<span
						className={cn("tabular", value === null ? "text-placeholder" : "text-label-secondary")}
					>
						{shown}
					</span>
					<Icon name="chevronUpDown" size="sm" className="text-placeholder" />
				</Button>
			}
		/>
	)
}

const HOUSEHOLD_UNITS = [
	{ value: "metric", label: "Metric (g/ml)" },
	{ value: "us", label: "US (oz, fl oz)" },
] as const

function HouseholdUnits({ value }: { value: Preferences["measurementSystem"] }) {
	const { run } = useRunAction("set_measurement_system")
	return (
		<Group label="Units" footer="Each device can still pick its own under General.">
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
			<MinutesPicker
				label="Weeknight max"
				field="weeknightMaxMinutes"
				options={WEEKNIGHT}
				value={stored.weeknightMaxMinutes}
			/>
			<MinutesPicker
				label="Weekend max"
				field="weekendMaxMinutes"
				options={WEEKEND}
				value={stored.weekendMaxMinutes}
			/>
		</Group>
	)
}

export function PreferencesSection() {
	const preferences = usePreferences()
	return (
		<Loaded value={preferences} label="Cooking" rows={3} control>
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
	)
}
