import { createFileRoute, redirect } from "@tanstack/react-router"
import { Suspense } from "react"
import { isSettingsSection, SettingsScreen, settingsSectionTitle } from "@/domains/settings"
import { useFrame } from "@/shell/frame"
import { useShellPreferences } from "@/shell/preferences"
import { ScreenFrame } from "@/shell/ScreenFrame"

// /settings/$section (S10): one section. A phone gives it its own page with ‹ Settings; desktop
// keeps the section nav beside it. An unknown section goes back to /settings.
function Section() {
	const { section } = Route.useParams()
	const frame = useFrame()
	const device = useShellPreferences()
	if (!isSettingsSection(section)) return null
	const phone = frame === "mobile"
	return (
		<ScreenFrame
			title={phone ? settingsSectionTitle(section) : "Settings"}
			back={phone ? { href: "/settings", action: "go_settings", label: "Settings" } : undefined}
		>
			<Suspense fallback={null}>
				<SettingsScreen section={section} frame={frame} device={device} />
			</Suspense>
		</ScreenFrame>
	)
}

export const Route = createFileRoute("/settings/$section")({
	beforeLoad: ({ params }) => {
		if (!isSettingsSection(params.section)) throw redirect({ to: "/settings" })
	},
	component: Section,
})
