// The Library's collections, on their own tab: every one the household made (Want to Try first), Cooked and
// Archived, which the Library keeps itself, then "New collection".
import { useMemo } from "react"
import { ListMotion, listItem } from "@/design-system/components/ListMotion"
import { shelfCards } from "../shelves"
import type { Collection, LibraryRecipe } from "../types"
import { collectionHref } from "./ActionLink"
import { CollectionCard, NewCollectionCard, SHELF_GLYPH } from "./CollectionCard"
import { SHELVES } from "./layout"

/** As many as a first screen holds: their pictures come at once. */
const SEEN = 6

export interface CollectionsTabProps {
	recipes: LibraryRecipe[]
	collections: Collection[]
	onNewCollection(): void
}

export function CollectionsTab({ recipes, collections, onNewCollection }: CollectionsTabProps) {
	const shelves = useMemo(() => shelfCards(recipes, collections), [recipes, collections])
	return (
		<ListMotion layout="grid" order={[...shelves.map((shelf) => shelf.id), "#new"]}>
			<ul aria-label="Collections" className={SHELVES}>
				{shelves.map((shelf, index) => (
					<li key={shelf.id} className="min-w-0" {...listItem(shelf.id)}>
						<CollectionCard
							title={shelf.name}
							count={shelf.count}
							coverUrls={shelf.coverUrls}
							soon={index < SEEN}
							glyph={shelf.system && SHELF_GLYPH[shelf.system]}
							href={collectionHref(shelf.id)}
							action="open_collection"
							input={{ collectionId: shelf.id }}
						/>
					</li>
				))}
				<li className="min-w-0" {...listItem("#new")}>
					<NewCollectionCard onCreate={onNewCollection} />
				</li>
			</ul>
		</ListMotion>
	)
}
