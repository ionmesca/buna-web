// A shelf in the Library rail (native CollectionCard.swift): a mosaic of its first photos on a
// white card, the name and "N recipes" under it. A shelf with recipes and not one photo wears the
// cream tag instead, with the drawing of the dish its recipes name most often (commit b8cabf95);
// an empty shelf wears its glyph. Imports rides the same card with its own line and badge.
// The dashed "New collection" card closes the rail.
import { type CSSProperties, type ReactNode, useState } from "react"
import type { DishKind } from "@/design-system/art/plates"
import { PLATES } from "@/design-system/art/plates"
import { cn } from "@/design-system/cn"
import { CountBadge } from "@/design-system/components/CountBadge"
import { Doodle, type DoodleName } from "@/design-system/components/Doodle"
import { FadeImage, PALE_DIM } from "@/design-system/components/FadeImage"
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

/**
 * The cream tag (native CollectionTagCover). Geometry lives in a 640 box over the photo: the
 * drawing centres on (330, 376) in a 150 square, turned 10° with the tag; the cover shows 460
 * units of height, and a frame wider than about 4:3 scales until the photo covers it.
 */
export function TagCover({ kind, className }: { kind: DishKind; className?: string }) {
	const doodle = PLATES[kind].doodle as DoodleName | undefined
	const k = "max(calc(100cqh / 460), calc(100cqw / 620))"
	const style = { "--k": k, containerType: "size" } as CSSProperties
	return (
		<div aria-hidden style={style} className={cn("relative", FRAME, className)}>
			<img
				src="/art/tags/tag-cream.webp"
				alt=""
				decoding="sync"
				className="absolute max-w-none"
				style={{
					width: "calc(var(--k) * 640)",
					height: "calc(var(--k) * 640)",
					left: "calc(50% - var(--k) * 330)",
					top: "calc(50% - var(--k) * 376)",
				}}
			/>
			{doodle ? (
				<span
					className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-10 mix-blend-multiply"
					style={{ width: "calc(var(--k) * 150)" }}
				>
					<Doodle name={doodle} look="colour" lineWidth={4} className="w-full" />
				</span>
			) : null}
			{PALE_DIM}
		</div>
	)
}

/** A shelf's cover: its photos; the cream tag while it has recipes and no photo that loads; the
 *  shelf's own glyph on a quiet plate while it is empty. */
export function ShelfCover({
	coverUrls,
	count,
	tagKind = "unknown",
	glyph = "stack",
	soon = false,
}: {
	coverUrls: string[]
	count: number
	tagKind?: DishKind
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
	if (count > 0) return <TagCover kind={tagKind} />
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
	/** The tag's drawing while the shelf has recipes and no photo. */
	tagKind?: DishKind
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
	const { title, count, coverUrls = [], tagKind, glyph, soon, subtitle, badgeCount = 0 } = props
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
				{props.cover ?? <ShelfCover {...{ coverUrls, count, tagKind, glyph, soon }} />}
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
