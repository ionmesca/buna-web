// The desktop sidebar's Collections (the shell's SidebarCollections slot): every collection, Want
// to Try first, each a link to its page with its count. Nothing while there are none or they load.
import { NAV_ROW } from "@/design-system/components/nav-row"
import { Icon } from "@/design-system/icons/Icon"
import { useCollections } from "../data"
import { ActionLink, collectionHref } from "./ActionLink"

export function SidebarCollections() {
	const collections = useCollections()
	if (collections.status !== "ready" || collections.data.length === 0) return null
	return (
		<nav aria-label="Collections" className="flex flex-col gap-px">
			<h2 className="px-sm pt-sm pb-xs text-group-label text-label-secondary">Collections</h2>
			{collections.data.map((collection) => (
				<ActionLink
					key={collection.id}
					href={collectionHref(collection.id)}
					action="open_collection"
					input={{ collectionId: collection.id }}
					className={NAV_ROW}
				>
					<Icon name="stack" size="sm" />
					<span className="min-w-0 flex-1 truncate">{collection.name}</span>
					<span className="text-footnote text-label-secondary tabular-nums">
						{collection.count}
					</span>
				</ActionLink>
			))}
		</nav>
	)
}
