import type { IconName } from "@/design-system/icons/Icon"
import type { SettingsSection } from "../actions/sections"

export const SECTION_ICON: Record<SettingsSection, IconName> = {
	general: "settings",
	keyboard: "keyboard",
	account: "account",
	household: "household",
	plan: "billing",
	preferences: "preferences",
	"connected-apps": "apps",
	setup: "listNumbers",
	keys: "key",
	email: "email",
	"delete-account": "delete",
}
