// The import sheet's staged photos or PDF (native ImportLinkView's attachments): the strip above
// the link field and the one line about the file just refused.
import { AttachmentStrip } from "@/design-system/components/AttachmentStrip"
import { canAddMore } from "../attachments"
import type { ImportFilesTray } from "./import-files"

/**
 * The staged photos or PDF above the field, and the one line about the file just refused (kept
 * mounted, so the first refusal is announced). Fixed while they are being sent: what goes is
 * what was there when Import was pressed.
 */
export function StagedFiles({
	files,
	locked,
	onChange,
}: {
	files: ImportFilesTray
	locked: boolean
	onChange(): void
}) {
	const tiles = files.items.map((item) =>
		item.kind === "document"
			? { id: item.id, document: true as const, ...(item.name ? { name: item.name } : {}) }
			: { id: item.id, src: item.preview ?? "" },
	)
	const add = () => {
		onChange()
		files.pick()
	}
	return (
		// With nothing to show it takes no room in the form (its gap is the form's own).
		<div className="flex flex-col gap-xs has-[>p:only-child:empty]:-mb-lg">
			{tiles.length > 0 ? (
				<AttachmentStrip
					items={tiles}
					{...(locked
						? {}
						: {
								onRemove: (id: string) => {
									onChange()
									files.remove(id)
								},
								...(canAddMore(files.items)
									? { add: { label: "Attach another", onAdd: add } }
									: {}),
							})}
				/>
			) : null}
			<p role="status" className="px-xs text-caption text-label-secondary text-pretty">
				{files.note}
			</p>
		</div>
	)
}
