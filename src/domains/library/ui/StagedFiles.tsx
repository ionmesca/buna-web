// Add a recipe's staged photos or PDF (native ImportLinkView's attachments): the strip above
// the link field and the one line about the file just refused.
import { useRef } from "react"
import { AttachmentStrip } from "@/design-system/components/AttachmentStrip"
import { canAddMore } from "../attachments"
import { useBroughtFiles } from "./import-doors"
import type { ImportFilesTray } from "./import-files"

/**
 * The staged photos or PDF above the field, and the one line about the file just refused (kept
 * mounted, so the first refusal is announced). Fixed while they are being sent: what goes is
 * what was there when Add was pressed.
 */
export function StagedFiles({
	files,
	sending,
	onChange,
}: {
	files: ImportFilesTray
	sending: boolean
	onChange(): void
}) {
	const staged = files.items.map((item) =>
		item.kind === "document"
			? { id: item.id, document: true as const, ...(item.name ? { name: item.name } : {}) }
			: { id: item.id, src: item.preview ?? "" },
	)
	const waiting = Array.from({ length: files.waiting }, (_, index) => ({
		id: `waiting-${index}`,
		waiting: true as const,
	}))
	const tiles = [...staged, ...waiting]
	const form = useRef<Element | null>(null)
	useBroughtFiles(form, (brought) => {
		if (sending) return
		onChange()
		files.take(brought)
	})
	const add = () => {
		onChange()
		files.pick()
	}
	return (
		// With nothing to show it takes no room in the form (its gap is the form's own).
		<div
			ref={(box) => {
				form.current = box?.closest("form") ?? null
			}}
			className="flex flex-col gap-xs has-[>p:only-child:empty]:-mb-md"
		>
			{tiles.length > 0 ? (
				<AttachmentStrip
					items={tiles}
					// Its room for the overhanging ✕ sits outside, so the tiles line up with the field.
					className="-mx-1.5"
					{...(sending
						? { sending }
						: {
								onRemove: (id: string) => {
									onChange()
									files.remove(id)
								},
								...(files.waiting === 0 && canAddMore(files.items)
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
