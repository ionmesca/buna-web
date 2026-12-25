import { createFileRoute, redirect } from "@tanstack/react-router"
import { Suspense } from "react"
import {
	ASSISTANT_SECTIONS,
	isSettingsSection,
	SettingsScreen,
	settingsSectionTitle,
} from "@/domains/settings"
import { useFrame } from "@/shell/frame"
import { useShellPreferences } from "@/shell/preferences"
import { ScreenFrame } from "@/shell/ScreenFrame"
import { WithAssistant } from "@/shell/WithAssistant"

const TO_HOME = { href: "/settings", action: "go_settings", label: "Settings" }
/** Delete account opens from Account, so ‹ goes back there. */
const TO_ACCOUNT = {
	href: "/settings/account",
	action: "open_settings_section",
	input: { section: "account" },
	label: "Account",
}

// /settings/$section (S10): one section. A phone gives it its own page with ‹ Settings; desktop
// keeps the section nav beside it. An unknown section goes back to /settings.
function Section() {
	const { section } = Route.useParams()
	const frame = useFrame()
	const device = useShellPreferences()
	if (!isSettingsSection(section)) return null
	const phone = frame === "mobile"
	const page = (
		<ScreenFrame
			title={phone ? settingsSectionTitle(section) : "Settings"}
			back={phone ? (section === "delete-account" ? TO_ACCOUNT : TO_HOME) : undefined}
		>
			<Suspense fallback={null}>
				<SettingsScreen section={section} frame={frame} device={device} />
			</Suspense>
		</ScreenFrame>
	)
	// The assistant's own sections lead to Settings on an install without it.
	if (!ASSISTANT_SECTIONS.includes(section)) return page
	return <WithAssistant otherwise="/settings">{page}</WithAssistant>
}

export const Route = createFileRoute("/settings/$section")({
	beforeLoad: ({ params }) => {
		if (!isSettingsSection(params.section)) throw redirect({ to: "/settings" })
	},
	component: Section,
})
