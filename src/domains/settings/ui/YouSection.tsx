// You: who is signed in, which opens Account, and what this device alone does: its look (the shell keeps
// it), how amounts read (the measure domain's units lens) and, on a computer, single-letter shortcuts,
// which can be turned off (WCAG 2.1.4, for speech input and anyone they get in the way of).
import { useId } from "react"
import { useRunAction } from "@/actions"
import { SegmentedTabs } from "@/design-system/components/SegmentedTabs"
import { Switch } from "@/design-system/primitives/switch"
import { UNITS_NOTE, unitsLensOptions, useUnits } from "@/domains/measure"
import type { DevicePreferences } from "../actions/sections"
import { useCurrentUser } from "../data"
import { ProfileRow } from "./ProfileRow"
import { ActionLink, ControlRow, Group, ROW_CHEVRON, Row } from "./parts"
import { SET_SINGLE_LETTERS, SET_THEME } from "./shell-actions"
import { LoadError } from "./states"

const THEMES = [
	{ value: "system", label: "System" },
	{ value: "light", label: "Light" },
	{ value: "dark", label: "Dark" },
] as const

const LENSES = unitsLensOptions("list")

function Look({ theme }: { theme: DevicePreferences["theme"] }) {
	const { run } = useRunAction(SET_THEME)
	return (
		<ControlRow
			title="Look"
			control={
				<SegmentedTabs
					variant="segmented"
					aria-label="Look"
					items={THEMES}
					value={theme}
					onValueChange={(next) => void run({ theme: next })}
					className="w-full desktop:w-auto"
				/>
			}
		/>
	)
}

/** How amounts read on this device, shared by Read, Cook and Shopping. */
function Units() {
	const [lens, pick] = useUnits()
	const reads = LENSES.find((option) => option.lens === lens)?.detail
	return (
		<ControlRow
			title="Units"
			detail={`${reads}. ${UNITS_NOTE}`}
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
	)
}

function SingleLetters({ on }: { on: boolean }) {
	const { run } = useRunAction(SET_SINGLE_LETTERS)
	const label = useId()
	return (
		<Row
			title={<span id={label}>Single-letter shortcuts</span>}
			detail="Turn them off if you use speech input."
			trailing={
				<Switch
					aria-labelledby={label}
					checked={on}
					onCheckedChange={(enabled) => void run({ enabled })}
				/>
			}
		/>
	)
}

function Profile() {
	const me = useCurrentUser()
	if (me.status === "error") return <LoadError message={me.error.message} retry={me.retry} />
	return (
		<Group>
			<ActionLink
				href="/settings/account"
				action="open_settings_section"
				input={{ section: "account" }}
				className="press-row block outline-offset-[-2px]"
			>
				<ProfileRow trailing={ROW_CHEVRON} />
			</ActionLink>
		</Group>
	)
}

export function YouSection({ device, desktop }: { device: DevicePreferences; desktop: boolean }) {
	return (
		<>
			<Profile />
			<Group label="This device">
				<Look theme={device.theme} />
				<Units />
				{desktop ? <SingleLetters on={device.singleKeys} /> : null}
			</Group>
		</>
	)
}
