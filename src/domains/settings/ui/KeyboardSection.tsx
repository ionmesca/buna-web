// Keyboard (desktop): ⌘K always works; single-letter shortcuts can be turned off on this device
// (WCAG 2.1.4, for speech input and anyone they get in the way of); the full list opens the
// shell's Shortcuts sheet.
import { useId } from "react"
import { useRunAction } from "@/actions"
import { Button } from "@/design-system/primitives/button"
import { Switch } from "@/design-system/primitives/switch"
import type { DevicePreferences } from "../actions/sections"
import { Group, Lede, Row } from "./parts"
import { commandKey, SET_SINGLE_LETTERS, SHOW_SHORTCUTS } from "./shell-actions"

function Kbd({ children }: { children: string }) {
	return (
		<kbd className="rounded-chip bg-muted px-sm py-0.5 font-sans text-subtitle-strong text-label-secondary">
			{children}
		</kbd>
	)
}

export function KeyboardSection({ device }: { device: DevicePreferences }) {
	const letters = useRunAction(SET_SINGLE_LETTERS)
	const sheet = useRunAction(SHOW_SHORTCUTS)
	const switchLabel = useId()
	const key = commandKey()
	return (
		<>
			<Lede>Press {key} anywhere to search, jump to a page or run an action.</Lede>
			<Group>
				<Row title="Command menu" detail="Always on" trailing={<Kbd>{key}</Kbd>} />
				<Row
					title={<span id={switchLabel}>Single-letter shortcuts</span>}
					detail="One-key shortcuts (P, S, L, A, C, ? and the 1 to 4 tile keys) work whenever you aren't typing. Turn them all off if you use speech input, or if they get in your way."
					trailing={
						<Switch
							aria-labelledby={switchLabel}
							checked={device.singleKeys}
							onCheckedChange={(enabled) => void letters.run({ enabled })}
						/>
					}
				/>
				<Row
					title="All shortcuts"
					detail={device.singleKeys ? "Press ? anywhere to see them." : "Also in the command menu."}
					trailing={
						<Button size="sm" onClick={() => void sheet.run({})}>
							Show
						</Button>
					}
				/>
			</Group>
		</>
	)
}
