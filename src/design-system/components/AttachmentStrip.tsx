// The files a message or an import is carrying before it is sent (native AttachmentStrip): a row of
// 64 px thumbnails (a document wears its glyph and name), each with a small ✕ that overhangs its corner, and a dashed add tile while there is
// room. Evidence for the message, never the subject of the screen, so it stays small. The caller
// owns the caps and any refusal line; the strip only shows the add tile when given one.
import { cn } from "../cn"
import { Icon } from "../icons/Icon"
import { FadeImage, ImageFrame } from "./DishPlate"

export type AttachmentTile =
	| {
			id: string
			/** A small preview: an object URL or a path. */
			src: string
	  }
	| {
			id: string
			/** A document wears its glyph and name instead of a picture. */
			document: true
			name?: string
	  }

export interface AttachmentStripProps {
	items: readonly AttachmentTile[]
	/** The ✕ on each tile; leave out for a strip that can't be changed. */
	onRemove?(id: string): void
	/** The dashed tile, while the message has room for another. */
	add?: { label: string; onAdd(): void }
	className?: string
}

const TILE = "size-16 rounded-row"

// The badge stays small on a 64 px tile; its ::before grows the target past 44 px without moving
// anything (native: padding in, negative padding out).
const REMOVE = cn(
	"absolute -top-1.5 -right-1.5 grid size-[19px] cursor-pointer place-items-center rounded-full",
	"bg-card text-[9px] text-label-primary shadow-hairline",
	"before:absolute before:-inset-[13px] before:content-['']",
	"transition-[scale,opacity] duration-(--dur-press) ease-out active:scale-(--press-scale) active:opacity-(--press-opacity)",
)

/** "Photo 2 of 3", as native names a tile. */
export const tileLabel = (position: number, count: number) => `Photo ${position} of ${count}`

/** A document's tile names the document; a photo's says which photo it is. */
function labelOf(item: AttachmentTile, position: number, count: number) {
	if ("document" in item) return item.name ?? "Attached document"
	return tileLabel(position, count)
}

/** File type is evidence, not a category: the neutral glyph and the name, never a colour. */
function DocumentFace({ name, label }: { name?: string; label: string }) {
	return (
		<div
			role="img"
			aria-label={label}
			className={cn(TILE, "flex flex-col items-center justify-center gap-0.5 bg-surface px-1")}
		>
			<Icon name="document" className="text-[20px] text-label-secondary" />
			{name ? (
				<span aria-hidden className="w-full truncate text-center text-caption text-label-secondary">
					{name}
				</span>
			) : null}
		</div>
	)
}

export function AttachmentStrip({ items, onRemove, add, className }: AttachmentStripProps) {
	return (
		<ul
			aria-label="Attached"
			className={cn("flex gap-sm overflow-x-auto px-1.5 pt-2 pb-1", className)}
		>
			{items.map((item, index) => {
				const label = labelOf(item, index + 1, items.length)
				return (
					<li key={item.id} className="relative shrink-0">
						{"document" in item ? (
							<DocumentFace label={label} {...(item.name ? { name: item.name } : {})} />
						) : (
							<ImageFrame className={TILE}>
								<FadeImage src={item.src} alt={label} />
							</ImageFrame>
						)}
						{onRemove ? (
							<button
								type="button"
								aria-label={`Remove ${"document" in item ? label : label.toLowerCase()}`}
								className={REMOVE}
								onClick={() => onRemove(item.id)}
							>
								<Icon name="close" />
							</button>
						) : null}
					</li>
				)
			})}
			{add ? (
				<li className="shrink-0">
					<button
						type="button"
						aria-label={add.label}
						onClick={add.onAdd}
						className={cn(
							TILE,
							"grid cursor-pointer place-items-center border border-separator border-dashed text-label-secondary",
							"transition-[scale,opacity] duration-(--dur-press) ease-out hover:bg-fill-hover active:scale-(--press-scale) active:opacity-(--press-opacity)",
						)}
					>
						<Icon name="add" />
					</button>
				</li>
			) : null}
		</ul>
	)
}
