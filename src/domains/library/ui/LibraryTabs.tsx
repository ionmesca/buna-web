// The Library's two sides, as Plan and Shopping have theirs: your recipes and your collections. In the
// desktop's header, and under the room's name on a phone.
import { SegmentedTabs } from "@/design-system/components/SegmentedTabs"

export type LibraryTab = "yours" | "collections"

const TABS: { value: LibraryTab; label: string }[] = [
	{ value: "yours", label: "Yours" },
	{ value: "collections", label: "Collections" },
]

export function LibraryTabs({
	tab,
	onTab,
	room,
}: {
	tab: LibraryTab
	onTab(tab: LibraryTab): void
	/** The phone's, as wide as the page. */
	room?: boolean
}) {
	return (
		<SegmentedTabs
			variant={room ? "room" : "tabs"}
			items={TABS}
			value={tab}
			onValueChange={onTab}
			aria-label="Library views"
		/>
	)
}
