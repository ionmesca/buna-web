// Settings' sections as metadata: their URLs, titles and the groups the desktop nav and the phone
// list show. Kept with the action metadata so routes and the catalogue can name a section without
// loading the room (scripts/check-dist.ts).

export const SETTINGS_SECTIONS = [
	"general",
	"keyboard",
	"account",
	"household",
	"preferences",
	"connected-apps",
	"setup",
	"keys",
	"email",
	"delete-account",
] as const

export type SettingsSection = (typeof SETTINGS_SECTIONS)[number]

const TITLES: Record<SettingsSection, string> = {
	general: "General",
	keyboard: "Keyboard",
	account: "Account",
	household: "Household",
	preferences: "Preferences",
	"connected-apps": "Connected apps",
	setup: "Setup",
	keys: "AI and keys",
	email: "Email",
	"delete-account": "Delete account",
}

export function isSettingsSection(value: unknown): value is SettingsSection {
	return typeof value === "string" && (SETTINGS_SECTIONS as readonly string[]).includes(value)
}

/** The section's title (its page title on the phone, its heading on desktop). */
export function settingsSectionTitle(section: SettingsSection): string {
	return TITLES[section]
}

/** Owner-only sections of a self-hosted Buna. */
export const THIS_BUNA_SECTIONS: readonly SettingsSection[] = ["setup", "keys", "email"]

/** Sections that set up or connect the assistant: an install without it has none of them. */
export const ASSISTANT_SECTIONS: readonly SettingsSection[] = ["keys", "email", "connected-apps"]

/** This device's preferences, as the shell keeps them (theme, single-letter shortcuts). */
export interface DevicePreferences {
	theme: "system" | "light" | "dark"
	singleKeys: boolean
}

export interface SectionGroup {
	/** Left out when its rows speak for themselves. */
	label?: string
	sections: SettingsSection[]
}

/**
 * The nav's groups. The phone's home is native's: Account is its profile card, and the rest is one
 * unlabelled group. Keyboard is a desktop setting (phones have no single-letter keys); This Buna shows
 * only to the owner of a self-hosted Buna. "Delete account" is reached from Account.
 */
export function sectionGroups(options: {
	desktop: boolean
	thisBuna: boolean
	/** The install has the assistant; without it, its sections leave (ASSISTANT_SECTIONS). */
	assistant: boolean
}): SectionGroup[] {
	const household: SettingsSection[] = ["household", "preferences", "connected-apps"]
	const groups: SectionGroup[] = options.desktop
		? [
				{ label: "You", sections: ["general", "keyboard", "account"] },
				{ label: "Household", sections: household },
			]
		: [{ sections: ["general", ...household] }]
	if (options.thisBuna) groups.push({ label: "This Buna", sections: [...THIS_BUNA_SECTIONS] })
	if (options.assistant) return groups
	return groups.map((group) => ({
		...group,
		sections: group.sections.filter((section) => !ASSISTANT_SECTIONS.includes(section)),
	}))
}
