// Food: how the household usually cooks (native PreferencesScreen › Cooking): for how many, and how long a
// weeknight or weekend dinner may take, then its units. Never a dinner time (owner ruling 08-30).
// Then what nobody here may be served (SafetyRules). Unset stays "Not set": settings report, never invent.
import { useRunAction } from "@/actions"
import { cn } from "@/design-system/cn"
import { AdaptiveMenu } from "@/design-system/components/AdaptiveMenu"
import { SegmentedTabs } from "@/design-system/components/SegmentedTabs"
import { ServingsStepper } from "@/design-system/components/ServingsStepper"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import { type Preferences, usePreferences } from "../data"
import { Group, Lede, ROW_HEIGHT, Row } from "./parts"
import { SafetyRules } from "./SafetyRules"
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
			aria-label="Cooking for"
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
	const shown = value === null ? NOT_SET : `Up to ${value} min`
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
					className={cn("gap-sm text-start text-body whitespace-normal", ROW_HEIGHT)}
				>
					{/* Where both have no room, the value takes a second line, not the label's words. */}
					<span className="min-w-min flex-1">{label}</span>
					<span
						className={cn(
							"tabular text-end",
							value === null ? "text-placeholder" : "text-label-secondary",
						)}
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
	{ value: "metric", label: "Metric" },
	{ value: "us", label: "US" },
] as const

function HouseholdUnits({ value }: { value: Preferences["measurementSystem"] }) {
	const { run } = useRunAction("set_measurement_system")
	return (
		<Row
			title="Units"
			detail={value ? undefined : NOT_SET}
			trailing={
				<SegmentedTabs
					variant="segmented"
					aria-label="Units"
					items={HOUSEHOLD_UNITS}
					value={value ?? ""}
					onValueChange={(measurementSystem) => void run({ measurementSystem })}
				/>
			}
		/>
	)
}

function Usually({ stored }: { stored: Preferences }) {
	return (
		<Group
			label="Usually"
			footer="Shared with your household. A device can have its own units, under You."
		>
			<Row wraps title="Cooking for" trailing={<Servings value={stored.servings} />} />
			<MinutesPicker
				label="On a weeknight"
				field="weeknightMaxMinutes"
				options={WEEKNIGHT}
				value={stored.weeknightMaxMinutes}
			/>
			<MinutesPicker
				label="On a weekend"
				field="weekendMaxMinutes"
				options={WEEKEND}
				value={stored.weekendMaxMinutes}
			/>
			<HouseholdUnits value={stored.measurementSystem} />
		</Group>
	)
}

export function FoodSection() {
	const preferences = usePreferences()
	return (
		<Loaded value={preferences} label="Usually" rows={4}>
			{(stored) =>
				stored ? (
					<>
						<Usually stored={stored} />
						<SafetyRules />
					</>
				) : (
					<Lede>This account has no household.</Lede>
				)
			}
		</Loaded>
	)
}
