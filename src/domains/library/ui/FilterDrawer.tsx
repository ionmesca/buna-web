// "Filters" (native FilterDrawer.swift): Tags, Time and Cuisine as chips, built from what the
// Library actually holds. Options OR within a section and AND across sections; the grid updates as
// they are picked. Clear drops them all.
import type { ReactNode } from "react"
import { Chip } from "@/design-system/components/Chip"
import { Button } from "@/design-system/primitives/button"
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/design-system/primitives/drawer"
import { filterCount, type LibraryFilter, NO_FILTER, TIME_LIMITS, toggleFilter } from "../browse"

export interface FilterDrawerProps {
	open: boolean
	onOpenChange(open: boolean): void
	facets: { tags: string[]; cuisines: string[] }
	filter: LibraryFilter
	onChange(filter: LibraryFilter): void
}

function Section({ title, children }: { title: string; children: ReactNode }) {
	return (
		<fieldset className="flex flex-col gap-sm">
			<legend className="px-xs pb-sm text-group-label text-label-secondary">{title}</legend>
			<div className="flex flex-wrap gap-xs">{children}</div>
		</fieldset>
	)
}

export function FilterDrawer({ open, onOpenChange, facets, filter, onChange }: FilterDrawerProps) {
	return (
		<Drawer open={open} onOpenChange={onOpenChange} desktop="popover" align="end">
			<DrawerContent>
				<DrawerHeader>
					<DrawerTitle>Filters</DrawerTitle>
				</DrawerHeader>
				{facets.tags.length > 0 ? (
					<Section title="Tags">
						{facets.tags.map((tag) => (
							<Chip
								key={tag}
								selected={filter.tags.includes(tag)}
								onClick={() => onChange(toggleFilter(filter, "tags", tag))}
							>
								{tag}
							</Chip>
						))}
					</Section>
				) : null}
				<Section title="Time">
					{TIME_LIMITS.map((limit) => (
						<Chip
							key={limit.minutes}
							selected={filter.maxMinutes.includes(limit.minutes)}
							onClick={() => onChange(toggleFilter(filter, "maxMinutes", limit.minutes))}
						>
							{limit.label}
						</Chip>
					))}
				</Section>
				{facets.cuisines.length > 0 ? (
					<Section title="Cuisine">
						{facets.cuisines.map((cuisine) => (
							<Chip
								key={cuisine}
								selected={filter.cuisines.includes(cuisine)}
								onClick={() => onChange(toggleFilter(filter, "cuisines", cuisine))}
							>
								{cuisine}
							</Chip>
						))}
					</Section>
				) : null}
				<Button
					variant="quiet"
					className="self-start"
					disabled={filterCount(filter) === 0}
					onClick={() => onChange(NO_FILTER)}
				>
					Clear
				</Button>
			</DrawerContent>
		</Drawer>
	)
}
