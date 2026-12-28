// What the Library can do, behind its name on a phone: a new recipe or collection, and how it is laid out.
import type { MenuSection } from "@/design-system/components/AdaptiveMenu"
import type { LibraryView } from "./LibraryToolbar"

export function libraryOptions(
	{ view, onView }: { view: LibraryView; onView(view: LibraryView): void },
	onImport: () => void,
	onNewCollection: () => void,
): MenuSection[] {
	return [
		{
			rows: [
				{ label: "Import recipe", icon: "add", onSelect: onImport },
				{ label: "New collection", icon: "stack", onSelect: onNewCollection },
			],
		},
		{
			label: "Show as",
			rows: [
				{ label: "Cards", icon: "apps", selected: view === "grid", onSelect: () => onView("grid") },
				{ label: "List", icon: "list", selected: view === "list", onSelect: () => onView("list") },
			],
		},
	]
}
