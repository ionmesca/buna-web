// The desktop sidebar's Collections (the shell's SidebarCollections slot): every collection, Want
// to Try first, each a link to its page with its newest photo and its count. Nothing while there are
// none or they load. Folded, the photo alone, named when the pointer rests on it.
import { useState } from "react"
import { cn } from "@/design-system/cn"
import { FadeImage, ImageFrame } from "@/design-system/components/FadeImage"
import { NAV_ROW } from "@/design-system/components/nav-row"
import { Icon } from "@/design-system/icons/Icon"
import { useCollections } from "../data"
import type { Collection } from "../types"
import { ActionLink, collectionHref } from "./ActionLink"

/** A photo or the icon in the same small square, never a drawn plate: the drawings are not worth the weight
 *  the sidebar's first download would carry for them. */
function Cover({ collection }: { collection: Collection }) {
	const [cover] = collection.coverUrls
	const [failed, setFailed] = useState<string>()
	return (
		<ImageFrame className="grid size-5.5 place-items-center rounded-chip">
			{cover && cover !== failed ? (
				<FadeImage src={cover} alt="" loading="eager" onError={() => setFailed(cover)} />
			) : (
				<Icon name="stack" size="xs" />
			)}
		</ImageFrame>
	)
}

export function SidebarCollections({ folded }: { folded: boolean }) {
	const collections = useCollections()
	if (collections.status !== "ready" || collections.data.length === 0) return null
	return (
		<nav aria-label="Collections" className="flex flex-col gap-px">
			{folded ? null : (
				<h2 className="px-sm pb-xs text-group-label text-label-secondary">Collections</h2>
			)}
			{collections.data.map((collection) => (
				<ActionLink
					key={collection.id}
					href={collectionHref(collection.id)}
					action="open_collection"
					input={{ collectionId: collection.id }}
					className={cn(NAV_ROW, folded ? "justify-center px-0" : "pl-1.5")}
					{...(folded && { "aria-label": collection.name, "data-tip": "right" })}
				>
					<Cover collection={collection} />
					{folded ? null : (
						<>
							<span className="min-w-0 flex-1 truncate">{collection.name}</span>
							<span className="text-footnote text-label-secondary tabular-nums">
								{collection.count}
							</span>
						</>
					)}
				</ActionLink>
			))}
		</nav>
	)
}
