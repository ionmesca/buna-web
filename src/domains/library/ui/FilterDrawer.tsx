// "Filters" (native FilterDrawer.swift): Tags, Time and Cuisine as chips, built from what the
// Library actually holds. Options OR within a section and AND across sections; the grid updates as
// they are picked. Clear drops them all.
import type { ReactNode } from "react"
import { cn } from "@/design-system/cn"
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

export function FilterChip({
	label,
	selected,
	onToggle,
}: {
	label: string
	selected: boolean
	onToggle(): void
}) {
	return (
		<button
			type="button"
			aria-pressed={selected}
			onClick={onToggle}
			className={cn(
				"min-h-8 rounded-capsule px-md text-subtitle outline-offset-2 pointer-coarse:min-h-(--touch-target)",
				"transition-[background-color,color] duration-(--dur-hover) ease-out",
				selected
					? "bg-selection-solid text-selection-on-solid"
					: "bg-card text-label-primary shadow-hairline [@media(hover:hover)]:hover:bg-fill-hover",
			)}
		>
			{label}
		</button>
	)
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
							<FilterChip
								key={tag}
								label={tag}
								selected={filter.tags.includes(tag)}
								onToggle={() => onChange(toggleFilter(filter, "tags", tag))}
							/>
						))}
					</Section>
				) : null}
				<Section title="Time">
					{TIME_LIMITS.map((limit) => (
						<FilterChip
							key={limit.minutes}
							label={limit.label}
							selected={filter.maxMinutes.includes(limit.minutes)}
							onToggle={() => onChange(toggleFilter(filter, "maxMinutes", limit.minutes))}
						/>
					))}
				</Section>
				{facets.cuisines.length > 0 ? (
					<Section title="Cuisine">
						{facets.cuisines.map((cuisine) => (
							<FilterChip
								key={cuisine}
								label={cuisine}
								selected={filter.cuisines.includes(cuisine)}
								onToggle={() => onChange(toggleFilter(filter, "cuisines", cuisine))}
							/>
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
