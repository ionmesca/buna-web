// General: this device's theme (the shell keeps it) and how amounts read on this device (the
// measure domain's units lens). The household's default units are under Preferences.
import { useRunAction } from "@/actions"
import { SegmentedTabs } from "@/design-system/components/SegmentedTabs"
import { UNITS_NOTE, unitsLensOptions, useUnits } from "@/domains/measure"
import type { DevicePreferences } from "../actions/sections"
import { ControlRow, Group } from "./parts"
import { SET_THEME } from "./shell-actions"

const THEMES = [
	{ value: "system", label: "System" },
	{ value: "light", label: "Light" },
	{ value: "dark", label: "Dark" },
] as const

const LENSES = unitsLensOptions("list")

/** How amounts read on this device (the measure domain's units lens, shared by Read, Cook, Shopping). */
function Units() {
	const [lens, pick] = useUnits()
	const chosen = LENSES.find((option) => option.lens === lens)
	return (
		<Group label="Kitchen" footer={`${UNITS_NOTE} This device only.`}>
			<ControlRow
				title="Units"
				detail={chosen?.detail}
				control={
					<SegmentedTabs
						variant="segmented"
						aria-label="Units"
						items={LENSES.map((option) => ({ value: option.lens, label: option.label }))}
						value={lens}
						onValueChange={pick}
						className="w-full desktop:w-auto"
					/>
				}
			/>
		</Group>
	)
}

export function GeneralSection({ device }: { device: DevicePreferences }) {
	const { run } = useRunAction(SET_THEME)
	return (
		<>
			<Group label="Appearance">
				<ControlRow
					title="Theme"
					detail="Follows your device unless you pick one."
					control={
						<SegmentedTabs
							variant="segmented"
							aria-label="Theme"
							items={THEMES}
							value={device.theme}
							onValueChange={(theme) => void run({ theme })}
							className="w-full desktop:w-auto"
						/>
					}
				/>
			</Group>
			<Units />
		</>
	)
}
