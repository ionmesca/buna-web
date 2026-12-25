import { createFileRoute, redirect } from "@tanstack/react-router"
import { Suspense } from "react"
import { z } from "zod/mini"
import { isSettingsSection, SettingsScreen, settingsSectionTitle } from "@/domains/settings"
import { useFrame } from "@/shell/frame"
import { useShellPreferences } from "@/shell/preferences"
import { ScreenFrame } from "@/shell/ScreenFrame"

const TO_HOME = { href: "/settings", action: "go_settings", label: "Settings" }
/** Delete account opens from Account, so ‹ goes back there. */
const TO_ACCOUNT = {
	href: "/settings/account",
	action: "open_settings_section",
	input: { section: "account" },
	label: "Account",
}

// /settings/$section (S10): one section. A phone gives it its own page with ‹ Settings; desktop
// keeps the section nav beside it. An unknown section goes back to /settings. ?checkout= is where
// the payment provider sends a buyer back to Plan; ?limit= is Plan opened from a limit that ran out.
function Section() {
	const { section } = Route.useParams()
	const { checkout, limit } = Route.useSearch()
	const frame = useFrame()
	const device = useShellPreferences()
	if (!isSettingsSection(section)) return null
	const phone = frame === "mobile"
	return (
		<ScreenFrame
			title={phone ? settingsSectionTitle(section) : "Settings"}
			back={phone ? (section === "delete-account" ? TO_ACCOUNT : TO_HOME) : undefined}
		>
			<Suspense fallback={null}>
				<SettingsScreen
					section={section}
					frame={frame}
					device={device}
					checkout={checkout}
					limit={limit}
				/>
			</Suspense>
		</ScreenFrame>
	)
}

export const Route = createFileRoute("/settings/$section")({
	validateSearch: z.object({
		checkout: z.catch(z.optional(z.enum(["success", "pack_success"])), undefined),
		limit: z.catch(z.optional(z.enum(["messages", "voice", "imports"])), undefined),
	}),
	beforeLoad: ({ params }) => {
		if (!isSettingsSection(params.section)) throw redirect({ to: "/settings" })
	},
	component: Section,
})
