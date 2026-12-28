// The photos or the PDF Add a recipe is carrying (native ImportAttachmentTray, recipeImport
// policy): the browser's own file picker (on a phone it offers the camera and the photo library),
// photos re-encoded before they are staged, the caps checked when a file is offered and again as
// it lands, and one line about the file just refused. Sending them is import-submit's job.
import {
	type ReactNode,
	type RefObject,
	useEffect,
	useRef,
	useState,
	useSyncExternalStore,
} from "react"
import { useBackend } from "@/backend"
import { useInstanceStatus } from "@/domains/household"
import { encodePhoto } from "@/lib/encode-photo"
import {
	canAddMore,
	cleanName,
	type FileRefusal,
	kindOf,
	MAX_IMAGES,
	REFUSAL_COPY,
	refusalFor,
	refusalOfPrepared,
	type StagedFile,
} from "../attachments"
import type { HeldForm } from "./kept-form"

export interface ImportFilesTray {
	items: StagedFile[]
	/** Picked photos still being re-encoded that have room here. */
	waiting: number
	/** The sentence about the file just refused, if one was. */
	note?: string
	/** The hidden file field; render it once. */
	field: ReactNode
	/** Files brought some other way: pasted, or dropped on the page. */
	take(files: File[]): void
	/** Opens the picker (only ever from a person's own press). */
	pick(): void
	remove(id: string): void
	clear(): void
}

type Prepared = StagedFile | FileRefusal

async function prepare(file: File, items: readonly StagedFile[]): Promise<Prepared> {
	const kind = kindOf(file)
	if (!kind) return "unsupportedType"
	const early = refusalFor(items, kind)
	if (early) return early
	if (kind === "document") {
		const name = cleanName(file.name)
		return {
			id: crypto.randomUUID(),
			kind,
			blob: file,
			contentType: "application/pdf",
			...(name ? { name } : {}),
		}
	}
	const encoded = await encodePhoto(file)
	if (!encoded) return "unreadableImage"
	return {
		id: crypto.randomUUID(),
		kind,
		blob: encoded.blob,
		contentType: "image/jpeg",
		preview: encoded.preview,
	}
}

/** The hidden file field: photos and PDFs, several at once; the browser's picker opens from it. */
function FilePicker({
	input,
	onFiles,
}: {
	input: RefObject<HTMLInputElement | null>
	onFiles(files: File[]): void
}) {
	return (
		<input
			ref={input}
			type="file"
			accept="image/*,application/pdf"
			multiple
			hidden
			tabIndex={-1}
			onChange={(event) => {
				const files = [...(event.target.files ?? [])]
				event.target.value = ""
				if (files.length) onFiles(files)
			}}
		/>
	)
}

const release = (item: StagedFile) => item.preview && URL.revokeObjectURL(item.preview)

/**
 * Whether this install can take photos and PDFs: the hosted backend has the upload route, a
 * self-hosted one has no importer to read them, so it never shows the door. The demo always can.
 */
export function useCanAttach(): boolean {
	const backend = useBackend()
	const instance = useInstanceStatus()
	if (!backend.importFiles) return false
	if (backend.mode === "fake") return true
	return instance.status === "ready" && instance.data.edition === "cloud"
}

/** What is staged is the form's own (kept-form.ts), which can outlive this. */
export function useImportFiles(form: HeldForm): ImportFilesTray {
	const { files: items } = useSyncExternalStore(form.subscribe, form.now)
	const [refusal, setRefusal] = useState<FileRefusal>()
	const [preparing, setPreparing] = useState(0)
	const input = useRef<HTMLInputElement>(null)
	const alive = useRef(true)

	// The tray as it stands right now: preparing a photo suspends, so a late file is judged
	// against what landed meanwhile, not against the tray it was offered to.
	const current = () => form.now().files
	const set = (files: StagedFile[]) => form.set({ files })

	const takeEach = async (files: File[]) => {
		for (const file of files) {
			const prepared = await prepare(file, current()).catch(() => "unreadableImage" as const)
			if (!alive.current) {
				if (typeof prepared !== "string") release(prepared)
				return
			}
			setPreparing((n) => n - 1)
			const late = typeof prepared === "string" ? prepared : refusalOfPrepared(current(), prepared)
			if (late) {
				if (typeof prepared !== "string") release(prepared)
				setRefusal(late)
				continue
			}
			set([...current(), prepared as StagedFile])
		}
	}

	// In the order they were brought: a PDF is ready at once, and must not overtake photos.
	const line = useRef(Promise.resolve())
	const take = (files: File[]) => {
		setPreparing((n) => n + files.length)
		// Only here, not as each photo lands: a good one must not hide what happened to a bad one.
		setRefusal(undefined)
		line.current = line.current.then(() => takeEach(files))
	}

	useEffect(() => {
		alive.current = true
		return () => {
			alive.current = false
		}
	}, [])

	const field = <FilePicker input={input} onFiles={take} />

	return {
		items,
		waiting: canAddMore(items) ? Math.min(preparing, MAX_IMAGES - items.length) : 0,
		...(refusal ? { note: REFUSAL_COPY[refusal] } : {}),
		field,
		take,
		pick: () => input.current?.click(),
		remove: (id) => {
			const gone = current().find((item) => item.id === id)
			if (gone) release(gone)
			set(current().filter((item) => item.id !== id))
			// Removing the file that filled the tray answers the last refusal.
			setRefusal(undefined)
		},
		clear: () => {
			for (const item of current()) release(item)
			set([])
			setRefusal(undefined)
		},
	}
}
