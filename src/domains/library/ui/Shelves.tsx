// The Library's rail (native CookbookView shelves): Imports while there are any, every collection
// (Want to Try first), Cooked, Archived, then "New collection". A snap rail of 156 px cards on a
// phone; a wrapping band of cards on desktop (web prototype "Collections" band).
import { useMemo } from "react"
import { cn } from "@/design-system/cn"
import { ListMotion, listItem } from "@/design-system/components/ListMotion"
import { importRow, importsSummary } from "../rules"
import { shelfCards } from "../shelves"
import type { Collection, ImportJob, LibraryRecipe } from "../types"
import { collectionHref } from "./ActionLink"
import { CollectionCard, NewCollectionCard } from "./CollectionCard"

export interface ShelvesProps {
	recipes: LibraryRecipe[]
	collections: Collection[]
	imports: ImportJob[]
	now: number
	onNewCollection(): void
}

const ITEM = "w-[156px] shrink-0 snap-start desktop:w-auto"

export function Shelves({ recipes, collections, imports, now, onNewCollection }: ShelvesProps) {
	const shelves = useMemo(() => shelfCards(recipes, collections), [recipes, collections])
	const rows = imports.map((job) => importRow(job, now))
	const summary = importsSummary(rows)
	const order = [...(imports.length ? ["#imports"] : []), ...shelves.map((s) => s.id), "#new"]
	return (
		<section aria-label="Collections" className="flex flex-col gap-sm">
			<h2 className="hidden text-group-label text-label-secondary desktop:block">Collections</h2>
			<ListMotion layout="grid" order={order}>
				<ul
					className={cn(
						"-mx-xl flex snap-x snap-mandatory scroll-px-xl gap-md overflow-x-auto px-xl pb-xs desktop:-mx-lg desktop:scroll-px-lg desktop:px-lg [scrollbar-width:none]",
						"desktop:mx-0 desktop:grid desktop:grid-cols-[repeat(auto-fill,minmax(136px,1fr))] desktop:overflow-visible desktop:px-0",
					)}
				>
					{imports.length > 0 ? (
						<li className={ITEM} {...listItem("#imports")}>
							<CollectionCard
								title="Imports"
								count={imports.length}
								coverUrls={imports
									.flatMap((job) => (job.imageUrl ? [job.imageUrl] : []))
									.slice(0, 4)}
								glyph="download"
								subtitle={summary.line}
								badgeCount={summary.needsYou}
								href="/library/imports"
								action="open_imports"
							/>
						</li>
					) : null}
					{shelves.map((shelf) => (
						<li key={shelf.id} className={ITEM} {...listItem(shelf.id)}>
							<CollectionCard
								title={shelf.name}
								count={shelf.count}
								coverUrls={shelf.coverUrls}
								tagKind={shelf.tagKind ?? (shelf.count > 0 ? "unknown" : undefined)}
								glyph={
									shelf.system === "cooked"
										? "done"
										: shelf.system === "archived"
											? "archive"
											: undefined
								}
								href={collectionHref(shelf.id)}
								action="open_collection"
								input={{ collectionId: shelf.id }}
							/>
						</li>
					))}
					<li className={ITEM} {...listItem("#new")}>
						<NewCollectionCard onCreate={onNewCollection} />
					</li>
				</ul>
			</ListMotion>
		</section>
	)
}
