import type { IconName } from "@/design-system/icons/Icon"
import type { SettingsSection } from "../actions/sections"

export const SECTION_ICON: Record<SettingsSection, IconName> = {
	you: "account",
	account: "account",
	household: "household",
	food: "forkKnife",
	agents: "apps",
	plan: "billing",
	setup: "listNumbers",
	keys: "key",
	email: "email",
	"delete-account": "delete",
}
