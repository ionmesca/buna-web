// Finding a section. Desktop: the left column of grouped section links, the current one marked.
// Phone: the Settings page itself, a profile card, then the same groups as rows with their values,
// and Sign out (native SettingsView root).
import { NAV_ROW } from "@/design-system/components/nav-row"
import { Icon } from "@/design-system/icons/Icon"
import type { SetupProgress } from "@/domains/household"
import { type SectionGroup, type SettingsSection, settingsSectionTitle } from "../actions/sections"
import { SignOutButton } from "./AccountSection"
import { ProfileRow } from "./ProfileRow"
import { ActionLink, Group, ROW_CHEVRON, SectionLinkRow } from "./parts"
import { SECTION_ICON } from "./section-icons"

const progressText = (progress: SetupProgress | null) =>
	progress && progress.done < progress.total ? `${progress.done} of ${progress.total}` : undefined

export function SettingsNav({
	groups,
	current,
	progress,
}: {
	groups: SectionGroup[]
	current: SettingsSection
	progress: SetupProgress | null
}) {
	return (
		<nav aria-label="Settings sections" className="flex flex-col gap-lg">
			{groups.map((group) => (
				<div key={group.sections[0]} className="flex flex-col gap-px">
					<p className="px-sm pb-xs text-group-label text-label-secondary">{group.label}</p>
					{group.sections.map((section) => {
						const active = section === current
						return (
							<ActionLink
								key={section}
								href={`/settings/${section}`}
								action="open_settings_section"
								input={{ section }}
								aria-current={active ? "page" : undefined}
								className={NAV_ROW}
							>
								<Icon name={SECTION_ICON[section]} active={active} size="sm" />
								<span className="min-w-0 flex-1 truncate">{settingsSectionTitle(section)}</span>
								{section === "setup" ? (
									<span className="tabular text-footnote text-label-secondary">
										{progressText(progress)}
									</span>
								) : null}
							</ActionLink>
						)
					})}
				</div>
			))}
		</nav>
	)
}

export function SettingsRoot({
	groups,
	householdName,
	apps,
	progress,
}: {
	groups: SectionGroup[]
	householdName: string | null
	/** How many apps are connected; null until the list answers. None goes unsaid. */
	apps: number | null
	progress: SetupProgress | null
}) {
	const value = (section: SettingsSection) =>
		section === "household"
			? (householdName ?? undefined)
			: section === "connected-apps"
				? apps || undefined
				: section === "setup"
					? progressText(progress)
					: undefined
	return (
		<div className="flex flex-col gap-xl px-xl pb-xxl">
			<Group>
				<ActionLink
					href="/settings/account"
					action="open_settings_section"
					input={{ section: "account" }}
					className="press-row block outline-offset-[-2px]"
				>
					<ProfileRow trailing={ROW_CHEVRON} />
				</ActionLink>
			</Group>
			{groups.map((group) => (
				<Group key={group.sections[0]} label={group.label}>
					{group.sections.map((section) => (
						<SectionLinkRow
							key={section}
							section={section}
							title={settingsSectionTitle(section)}
							icon={SECTION_ICON[section]}
							value={value(section)}
						/>
					))}
				</Group>
			))}
			<Group>
				<SignOutButton className="min-h-13 text-body" />
			</Group>
		</div>
	)
}
