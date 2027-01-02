// Finding a page. The desktop's sidebar while Settings is open, folded to icons like the rooms'; on a phone
// the Settings page itself, the same pages as rows.
import { cn } from "@/design-system/cn"
import { NAV_ROW } from "@/design-system/components/nav-row"
import { Icon } from "@/design-system/icons/Icon"
import type { SetupProgress } from "@/domains/household"
import {
	menuSection,
	type SectionGroup,
	type SettingsSection,
	settingsSectionTitle,
} from "../actions/sections"
import { ActionLink, Group, SectionLinkRow } from "./parts"
import { SECTION_ICON } from "./section-icons"

interface MenuProps {
	groups: SectionGroup[]
	progress: SetupProgress | null
	/** Suggested safety rules waiting for an answer, on Food. */
	suggested: number
}

/** What a page's row says beside its name: how far setup is, how many suggestions wait. */
function waiting(section: SettingsSection, { progress, suggested }: MenuProps) {
	if (section === "food") return suggested || undefined
	if (section !== "setup" || !progress || progress.done >= progress.total) return undefined
	return `${progress.done} of ${progress.total}`
}

export function SettingsNav({
	current,
	folded,
	...menu
}: MenuProps & { current: SettingsSection; folded: boolean }) {
	const marked = menuSection(current)
	return (
		<nav aria-label="Settings pages" className="flex flex-col gap-lg">
			{menu.groups.map((group) => (
				<div key={group.sections[0]} className="flex flex-col gap-px">
					{group.label && !folded ? (
						<p className="px-sm pb-xs text-group-label text-label-secondary">{group.label}</p>
					) : null}
					{group.sections.map((section) => {
						const active = section === marked
						const title = settingsSectionTitle(section)
						const value = waiting(section, menu)
						return (
							<ActionLink
								key={section}
								href={`/settings/${section}`}
								action="open_settings_section"
								input={{ section }}
								aria-current={active ? "page" : undefined}
								className={cn(NAV_ROW, folded && "justify-center")}
								{...(folded && { "aria-label": title, "data-tip": "right" })}
							>
								<Icon name={SECTION_ICON[section]} active={active} size="sm" />
								{folded ? null : (
									<>
										<span className="min-w-0 flex-1 truncate">{title}</span>
										{value ? (
											<span className="tabular text-footnote text-label-secondary">{value}</span>
										) : null}
									</>
								)}
							</ActionLink>
						)
					})}
				</div>
			))}
		</nav>
	)
}

export function SettingsRoot(menu: MenuProps) {
	return (
		<div className="flex flex-col gap-xl px-xl pt-sm pb-xxl">
			{menu.groups.map((group) => (
				<Group key={group.sections[0]} label={group.label}>
					{group.sections.map((section) => (
						<SectionLinkRow
							key={section}
							section={section}
							title={settingsSectionTitle(section)}
							icon={SECTION_ICON[section]}
							value={waiting(section, menu)}
						/>
					))}
				</Group>
			))}
		</div>
	)
}
