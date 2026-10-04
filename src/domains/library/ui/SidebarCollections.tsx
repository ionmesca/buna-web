// The desktop sidebar's Collections (the shell's SidebarCollections slot): every collection, Want
// to Try first, each a link to its page with its count. Nothing while there are none or they load.
import { cn } from "@/design-system/cn"
import { Icon } from "@/design-system/icons/Icon"
import { useCollections } from "../data"
import { ActionLink, collectionHref } from "./ActionLink"

const ROW = cn(
	"flex h-(--nav-item-height) w-full min-w-0 items-center gap-sm rounded-chip px-sm",
	"text-subtitle text-label-primary outline-offset-[-2px] select-none",
	"hover:bg-fill-hover hover:transition-[background-color] hover:duration-(--dur-hover) hover:ease-out",
	"active:bg-muted active:duration-0",
)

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
					className={ROW}
				>
					<Icon name="stack" size="sm" className="text-label-secondary" />
					<span className="min-w-0 flex-1 truncate">{collection.name}</span>
					<span className="text-footnote text-label-secondary tabular-nums">
						{collection.count}
					</span>
				</ActionLink>
			))}
		</nav>
	)
}
