import { createFileRoute } from "@tanstack/react-router"
import { settingsSectionTitle } from "@/domains/settings"
import { useFrame } from "@/shell/frame"
import { useRoomBehind } from "@/shell/room-behind"
import { SettingsPage } from "./-settings-page"

// /settings: the list of its pages on a phone, with the way back to the room it was opened from; on the
// desktop, where the sidebar lists them, You (S10).
function Settings() {
	const phone = useFrame() === "mobile"
	const { href, label } = useRoomBehind("plan")
	return (
		<SettingsPage
			section={null}
			title={phone ? "Settings" : settingsSectionTitle("you")}
			back={phone ? { href, label, action: "close_settings" } : undefined}
		/>
	)
}

export const Route = createFileRoute("/settings/")({ component: Settings })
