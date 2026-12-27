// The Library's rail (native CookbookView shelves): Imports while there are any, every collection
// (Want to Try first), Cooked, Archived, then "New collection". A snap rail of 156 px cards on a
// phone; a wrapping band of cards on desktop (web prototype "Collections" band). The Imports cover
// is its first four jobs: what each found, or where it came from.
import { useMemo } from "react"
import { ListMotion, listItem } from "@/design-system/components/ListMotion"
import { importRow, importsSummary } from "../rules"
import { shelfCards } from "../shelves"
import type { Collection, ImportJob, LibraryRecipe } from "../types"
import { collectionHref } from "./ActionLink"
import { CollectionCard, Mosaic, NewCollectionCard, SHELF_GLYPH } from "./CollectionCard"
import { HEADING, RAIL, SHELF } from "./layout"
import { SourcePicture } from "./SourcePicture"

/** More shelves than the rail shows before it is scrolled. */
const SHELVES_SEEN = 6

export interface ShelvesProps {
	recipes: LibraryRecipe[]
	collections: Collection[]
	imports: ImportJob[]
	now: number
	onNewCollection(): void
}

export function Shelves({ recipes, collections, imports, now, onNewCollection }: ShelvesProps) {
	const shelves = useMemo(() => shelfCards(recipes, collections), [recipes, collections])
	const rows = imports.map((job) => importRow(job, now))
	const summary = importsSummary(rows)
	const order = [...(imports.length ? ["#imports"] : []), ...shelves.map((s) => s.id), "#new"]
	return (
		<section aria-label="Collections" className="flex flex-col gap-md">
			<h2 className={`${HEADING} max-desktop:hidden`}>Collections</h2>
			<ListMotion layout="grid" order={order}>
				<ul className={RAIL} data-rail>
					{imports.length > 0 ? (
						<li className={SHELF} {...listItem("#imports")}>
							<CollectionCard
								title="Imports"
								count={imports.length}
								cover={
									<Mosaic>
										{imports.slice(0, 4).map((job) => (
											<SourcePicture
												soon
												key={job.id}
												job={job}
												className="size-full text-[calc(22px/1.3)]"
											/>
										))}
									</Mosaic>
								}
								glyph="download"
								subtitle={summary.line}
								badgeCount={summary.needsYou}
								href="/library/imports"
								action="open_imports"
							/>
						</li>
					) : null}
					{shelves.map((shelf, index) => (
						<li key={shelf.id} className={SHELF} {...listItem(shelf.id)}>
							<CollectionCard
								title={shelf.name}
								count={shelf.count}
								coverUrls={shelf.coverUrls}
								soon={index < SHELVES_SEEN}
								tagKind={shelf.tagKind}
								glyph={shelf.system && SHELF_GLYPH[shelf.system]}
								href={collectionHref(shelf.id)}
								action="open_collection"
								input={{ collectionId: shelf.id }}
							/>
						</li>
					))}
					<li className={SHELF} {...listItem("#new")}>
						<NewCollectionCard onCreate={onNewCollection} />
					</li>
				</ul>
			</ListMotion>
		</section>
	)
}
