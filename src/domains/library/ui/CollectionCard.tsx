// A shelf in the Library rail (native CollectionCard.swift): a mosaic of its first photos on a
// white card, the name and "N recipes" under it. A shelf with recipes and not one picture shows a
// clean plate; an empty shelf wears its glyph. Imports rides the same card with its own line and badge.
// The dashed "New collection" card closes the rail.
import { type ReactNode, useState } from "react"
import { cn } from "@/design-system/cn"
import { CountBadge } from "@/design-system/components/CountBadge"
import { PlateArt } from "@/design-system/components/DishPlate"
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

/** A shelf's cover: its photos; a clean plate while it has recipes and no photo that loads; the
 *  shelf's own glyph on a quiet ground while it is empty. */
export function ShelfCover({
	coverUrls,
	count,
	glyph = "stack",
	soon = false,
}: {
	coverUrls: string[]
	count: number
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
	if (count > 0)
		return (
			<span className={cn(FRAME, "relative block bg-muted")}>
				<PlateArt />
			</span>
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
	/** Instead of the photos (Imports draws its jobs). */
	cover?: ReactNode
	glyph?: IconName
	/** Replaces "N recipes" (Imports counts jobs). */
	subtitle?: string
	/** How many need the household; zero shows nothing. */
	badgeCount?: number
	href: string
	action: string
	input?: Record<string, unknown>
	className?: string
}

export function CollectionCard(props: CollectionCardProps) {
	const { title, count, coverUrls = [], glyph, soon, subtitle, badgeCount = 0 } = props
	return (
		<ActionLink
			href={props.href}
			action={props.action}
			input={props.input}
			className={cn(
				"card-surface press-scale hover-wash flex min-w-0 flex-col gap-sm p-sm outline-offset-2",
				props.className,
			)}
		>
			<span className="relative">
				{props.cover ?? <ShelfCover {...{ coverUrls, count, glyph, soon }} />}
				<CountBadge count={badgeCount} className="absolute top-xs right-xs" />
			</span>
			<span className="flex min-w-0 flex-col gap-px px-0.5 pb-0.5">
				<span className="flex min-w-0 items-center gap-xs">
					{glyph ? (
						<span className="text-caption text-label-secondary">
							<Icon name={glyph} />
						</span>
					) : null}
					<span className="truncate text-subtitle-strong text-label-primary">{title}</span>
				</span>
				<span className="truncate text-caption text-label-secondary">
					{subtitle ?? recipeCountLine(count)}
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
			<span className="px-0.5 pb-[15px] text-caption text-label-secondary">New collection</span>
		</button>
	)
}
