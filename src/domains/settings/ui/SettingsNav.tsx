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

const progressText = (progress: SetupProgress | null) =>
	progress && progress.done < progress.total ? `${progress.done} of ${progress.total}` : undefined

interface MenuProps {
	groups: SectionGroup[]
	progress: SetupProgress | null
}

export function SettingsNav({
	groups,
	current,
	progress,
	folded,
}: MenuProps & { current: SettingsSection; folded: boolean }) {
	const marked = menuSection(current)
	return (
		<nav aria-label="Settings pages" className="flex flex-col gap-lg">
			{groups.map((group) => (
				<div key={group.sections[0]} className="flex flex-col gap-px">
					{group.label && !folded ? (
						<p className="px-sm pb-xs text-group-label text-label-secondary">{group.label}</p>
					) : null}
					{group.sections.map((section) => {
						const active = section === marked
						const title = settingsSectionTitle(section)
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
										{section === "setup" ? (
											<span className="tabular text-footnote text-label-secondary">
												{progressText(progress)}
											</span>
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

export function SettingsRoot({ groups, progress }: MenuProps) {
	return (
		<div className="flex flex-col gap-xl px-xl pt-sm pb-xxl">
			{groups.map((group) => (
				<Group key={group.sections[0]} label={group.label}>
					{group.sections.map((section) => (
						<SectionLinkRow
							key={section}
							section={section}
							title={settingsSectionTitle(section)}
							icon={SECTION_ICON[section]}
							value={section === "setup" ? progressText(progress) : undefined}
						/>
					))}
				</Group>
			))}
		</div>
	)
}
