// The household's menu: under its name at the top of the sidebar, and behind the person's own picture
// on a phone. Who is signed in, then the pages that belong to the account rather than to a room
// (Settings, Household, Connected apps), and the way out. It loads after first paint (after-paint.ts);
// the name and the picture that open it are the caller's own buttons.
import { useRunner } from "@/actions"
import { AdaptiveMenu, type MenuSection } from "@/design-system/components/AdaptiveMenu"
import { settingsSectionTitle, useSignedInPerson } from "@/domains/settings"
import { AccountAvatar } from "./AccountAvatar"
import { useFrame } from "./frame"
import { useHouseholdName } from "./household-name"

function useSections(desktop: boolean): MenuSection[] {
	const runner = useRunner()
	const run =
		(name: string, input: Record<string, unknown> = {}) =>
		() =>
			void runner.run(name, input, { source: "pointer" })
	const section = (name: "household" | "connected-apps") =>
		run("open_settings_section", { section: name })
	return [
		...(desktop
			? []
			: [
					{
						rows: [{ label: "Activity", icon: "clock", onSelect: run("open_activity") } as const],
					},
				]),
		{
			rows: [
				{ label: "Settings", icon: "settings", onSelect: run("go_settings") },
				{
					label: settingsSectionTitle("household"),
					icon: "members",
					onSelect: section("household"),
				},
				{
					label: settingsSectionTitle("connected-apps"),
					icon: "apps",
					onSelect: section("connected-apps"),
				},
				...(desktop
					? [{ label: "Shortcuts", icon: "keyboard", onSelect: run("show_shortcuts") } as const]
					: []),
			],
		},
		{ rows: [{ label: "Sign out", icon: "signOut", onSelect: run("sign_out") }] },
	]
}

export function HouseholdMenu({ open, onClose }: { open: boolean; onClose(): void }) {
	const desktop = useFrame() === "desktop"
	const { name, email } = useSignedInPerson()
	const household = useHouseholdName()
	return (
		<AdaptiveMenu
			label="Household menu"
			title={name || household}
			picture={<AccountAvatar size={desktop ? 32 : 44} />}
			// The sidebar has the household's name already; the phone's picture says only who you are.
			description={(desktop ? email : household) || undefined}
			sections={useSections(desktop)}
			open={open}
			onOpenChange={(next) => !next && onClose()}
		/>
	)
}
