// Settings' pages as metadata: their addresses, titles and the groups the sidebar and the phone's list
// show. Kept with the action metadata so routes and the catalogue can name a page without loading the
// room (scripts/check-dist.ts).

export const SETTINGS_SECTIONS = [
	"you",
	"account",
	"household",
	"food",
	"agents",
	"plan",
	"setup",
	"keys",
	"email",
	"delete-account",
] as const

export type SettingsSection = (typeof SETTINGS_SECTIONS)[number]

const TITLES: Record<SettingsSection, string> = {
	you: "You",
	account: "Account",
	household: "Household",
	food: "Food",
	agents: "Agents",
	plan: "Plan and payment",
	setup: "Setup",
	keys: "AI and keys",
	email: "Email",
	"delete-account": "Delete account",
}

/** Addresses these pages had before. Buna's emails, its pages for agents and people's bookmarks name them. */
const MOVED: Record<string, SettingsSection> = {
	general: "you",
	keyboard: "you",
	preferences: "food",
	"connected-apps": "agents",
}

export function isSettingsSection(value: unknown): value is SettingsSection {
	return typeof value === "string" && (SETTINGS_SECTIONS as readonly string[]).includes(value)
}

/** The page at an address: its own, or for an older address the page it leads to now. */
export function settingsSectionAt(address: string): SettingsSection | undefined {
	if (isSettingsSection(address)) return address
	return Object.hasOwn(MOVED, address) ? MOVED[address] : undefined
}

/** The page's title. */
export function settingsSectionTitle(section: SettingsSection): string {
	return TITLES[section]
}

/** The page a page is opened from, where that isn't Settings itself. */
const PARENTS: Partial<Record<SettingsSection, SettingsSection>> = {
	account: "you",
	"delete-account": "account",
}

/** The page the menu marks while `section` is open: Delete account and Account belong to You. */
export function menuSection(section: SettingsSection): SettingsSection {
	const parent = PARENTS[section]
	return parent ? menuSection(parent) : section
}

/** Where a page's ‹ goes: the page it is opened from, else (a phone) Settings itself. */
export function settingsSectionBack(section: SettingsSection, { phone }: { phone: boolean }) {
	const parent = PARENTS[section]
	if (parent)
		return {
			href: `/settings/${parent}`,
			action: "open_settings_section",
			input: { section: parent },
			label: TITLES[parent],
		}
	return phone ? { href: "/settings", action: "go_settings", label: "Settings" } : undefined
}

/** Owner-only pages of a self-hosted Buna. */
export const THIS_BUNA_SECTIONS: readonly SettingsSection[] = ["setup", "keys", "email"]

/** Pages that set up the assistant: an install without it has neither. */
export const ASSISTANT_SECTIONS: readonly SettingsSection[] = ["keys", "email"]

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
 * The menu: the same pages in the desktop's sidebar and in the phone's list. Plan and payment shows only
 * where the household is on a hosted plan; This Buna shows only to the owner of a self-hosted Buna.
 * Account is reached from You, and Delete account from there.
 */
export function sectionGroups(options: {
	thisBuna: boolean
	/** A hosted Buna with billing on: the household's plan. */
	plan?: boolean
	/** The install has the assistant; without it, its pages leave (ASSISTANT_SECTIONS). */
	assistant: boolean
}): SectionGroup[] {
	const groups: SectionGroup[] = [
		{
			sections: ["you", "household", "food", "agents", ...(options.plan ? ["plan" as const] : [])],
		},
	]
	if (options.thisBuna)
		groups.push({
			label: "This Buna",
			sections: THIS_BUNA_SECTIONS.filter(
				(section) => options.assistant || !ASSISTANT_SECTIONS.includes(section),
			),
		})
	return groups
}
