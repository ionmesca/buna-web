import { createFileRoute } from "@tanstack/react-router"
import { Suspense } from "react"
import { SettingsScreen } from "@/domains/settings"
import { useFrame } from "@/shell/frame"
import { useShellPreferences } from "@/shell/preferences"
import { ScreenFrame } from "@/shell/ScreenFrame"

// /settings: the grouped list on a phone; General beside the section nav on desktop (S10).
function Settings() {
	const frame = useFrame()
	const device = useShellPreferences()
	return (
		<ScreenFrame title="Settings" avatar={false}>
			<Suspense fallback={null}>
				<SettingsScreen section={null} frame={frame} device={device} />
			</Suspense>
		</ScreenFrame>
	)
}

export const Route = createFileRoute("/settings/")({ component: Settings })
