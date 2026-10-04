// Finding a section. Desktop: the left column of grouped section links, the current one marked.
// Phone: the Settings page itself, a profile card, then the same groups as rows with their values,
// and Sign out (native SettingsView root).
import { cn } from "@/design-system/cn"
import { Icon } from "@/design-system/icons/Icon"
import type { SetupProgress } from "@/domains/household"
import { type SectionGroup, type SettingsSection, settingsSectionTitle } from "../actions/sections"
import type { CurrentUser } from "../data"
import { SignOutButton } from "./AccountSection"
import { ActionLink, Group, Monogram, Row, SectionLinkRow } from "./parts"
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
		<nav aria-label="Settings sections" className="flex flex-col gap-px">
			{groups.map((group) => (
				<div key={group.label} className="flex flex-col gap-px">
					<p className="px-sm pt-lg pb-xs text-group-label text-label-secondary first:pt-0">
						{group.label}
					</p>
					{group.sections.map((section) => {
						const active = section === current
						return (
							<ActionLink
								key={section}
								href={`/settings/${section}`}
								action="open_settings_section"
								input={{ section }}
								aria-current={active ? "page" : undefined}
								className={cn(
									"flex min-h-8 items-center gap-sm rounded-row px-sm text-subtitle-strong",
									active
										? "bg-chrome-selected-wash text-label-primary"
										: "text-label-secondary [@media(hover:hover)]:hover:bg-fill-hover [@media(hover:hover)]:hover:text-label-primary",
								)}
							>
								<Icon name={SECTION_ICON[section]} active={active} />
								<span className="min-w-0 flex-1 truncate">{settingsSectionTitle(section)}</span>
								{section === "setup" ? (
									<span className="tabular text-subtitle text-label-secondary">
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
	user,
	householdName,
	progress,
}: {
	groups: SectionGroup[]
	user: CurrentUser | null
	householdName: string | null
	progress: SetupProgress | null
}) {
	const value = (section: SettingsSection) =>
		section === "household"
			? (householdName ?? undefined)
			: section === "setup"
				? progressText(progress)
				: undefined
	return (
		<div className="flex flex-col gap-xl px-lg pb-xxl">
			<Group>
				<ActionLink
					href="/settings/account"
					action="open_settings_section"
					input={{ section: "account" }}
					className="block"
				>
					<Row
						leading={
							<Monogram name={user?.name ?? user?.email ?? ""} className="size-12 text-row-title" />
						}
						title={<span className="text-row-title">{user?.name ?? "Your account"}</span>}
						detail={user?.email ?? undefined}
						trailing={<Icon name="chevronRight" size="sm" className="text-placeholder" />}
						className="py-md"
					/>
				</ActionLink>
			</Group>
			{groups.map((group) => (
				<Group key={group.label} label={group.label}>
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
				<SignOutButton className="min-h-13" />
			</Group>
		</div>
	)
}
