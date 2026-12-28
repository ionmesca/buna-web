// One of the Library's collections (native CollectionCard.swift): a mosaic of its first photos on a
// white card, the name and "N recipes" under it. One without a picture wears its glyph. The dashed "New
// collection" card stands last.
import { type ReactNode, useState } from "react"
import { cn } from "@/design-system/cn"
import { FadeImage } from "@/design-system/components/FadeImage"
import { Icon, type IconName } from "@/design-system/icons/Icon"
import { recipeCountLine } from "../rules"
import { ActionLink } from "./ActionLink"

const FRAME =
	"aspect-[4/3] w-full overflow-hidden rounded-chip shadow-[inset_0_0_0_var(--hairline)_var(--color-image-outline)]"

/** One picture fills the frame, two share it, three lean on a tall one, four make the grid. */
const PANES: Record<number, string> = {
	2: "grid-cols-2",
	3: "grid-cols-2 grid-rows-2 [&>:first-child]:row-span-2",
	4: "grid-cols-2 grid-rows-2",
}

/** Up to four pictures with hairline gaps, and never a pane without one. */
export function Mosaic({ children }: { children: ReactNode[] }) {
	return (
		<span className={cn(FRAME, "grid gap-px", PANES[children.length])}>
			{children.map((child, index) => (
				// biome-ignore lint/suspicious/noArrayIndexKey: panes are places; the picture inside has the key.
				<span key={index} className="relative min-h-0 overflow-hidden bg-muted">
					{child}
				</span>
			))}
		</span>
	)
}

/** A collection's cover: its photos, or its own glyph on a quiet ground while it has none that loads. */
export function ShelfCover({
	coverUrls,
	glyph = "stack",
	soon = false,
}: {
	coverUrls: string[]
	glyph?: IconName
	/** Its photos are fetched at once (Thumb). */
	soon?: boolean
}) {
	const [failed, setFailed] = useState<readonly string[]>([])
	const urls = coverUrls.filter((url) => !failed.includes(url))
	if (urls.length > 0)
		return (
			<Mosaic>
				{urls.map((url) => (
					<FadeImage
						key={url}
						src={url}
						alt=""
						loading={soon ? "eager" : "lazy"}
						onError={() => setFailed((gone) => [...gone, url])}
					/>
				))}
			</Mosaic>
		)
	return (
		<span
			className={cn(FRAME, "grid place-items-center bg-surface text-title text-label-secondary")}
		>
			<Icon name={glyph} />
		</span>
	)
}

/** How a shelf the Library keeps itself is marked: beside its name, and on its cover while empty. */
export const SHELF_GLYPH = { cooked: "done", archived: "archive" } as const satisfies Record<
	string,
	IconName
>

export interface CollectionCardProps {
	title: string
	count: number
	coverUrls?: string[]
	soon?: boolean
	glyph?: IconName
	href: string
	action: string
	input?: Record<string, unknown>
}

export function CollectionCard(props: CollectionCardProps) {
	const { title, count, coverUrls = [], glyph, soon } = props
	return (
		<ActionLink
			href={props.href}
			action={props.action}
			input={props.input}
			className="card-surface press-scale hover-wash flex min-w-0 flex-col gap-sm p-sm outline-offset-2"
		>
			<ShelfCover {...{ coverUrls, glyph, soon }} />
			<span className="flex min-w-0 flex-col gap-px px-0.5 pb-0.5">
				<span className="flex min-w-0 items-center gap-xs">
					{glyph ? (
						<span className="text-caption text-label-secondary">
							<Icon name={glyph} />
						</span>
					) : null}
					<span className="line-clamp-2 min-w-0 text-row-title text-label-primary">{title}</span>
				</span>
				<span className="truncate text-subtitle text-label-secondary">
					{recipeCountLine(count)}
				</span>
			</span>
		</ActionLink>
	)
}

export function NewCollectionCard({ onCreate }: { onCreate(): void }) {
	return (
		<button
			type="button"
			onClick={onCreate}
			className="press-scale hover-wash flex w-full min-w-0 flex-col gap-sm rounded-card p-sm text-left outline-offset-2"
		>
			<span className="grid aspect-[4/3] w-full place-items-center rounded-chip border-[1.3px] border-placeholder border-dashed text-[calc(20px/1.3)] text-label-secondary">
				<Icon name="add" />
			</span>
			<span className="px-0.5 pb-0.5 text-row-title text-label-secondary">New collection</span>
		</button>
	)
}
