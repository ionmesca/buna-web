// How a photo or a PDF reaches Add a recipe without its picker: pasted, or dropped on the page.
import { type RefObject, useEffect, useEffectEvent } from "react"

const carriesFiles = (event: DragEvent) => event.dataTransfer?.types.includes("Files") ?? false

const filesOf = (data: DataTransfer | null) => [...(data?.files ?? [])]

/** Words came along with the picture. A file copied in Finder brings its own name, which isn't. */
function copiedText(data: DataTransfer | null) {
	const names = new Set(filesOf(data).map((file) => file.name))
	const lines = (data?.getData("text/plain") ?? "").split(/[\r\n]+/)
	return lines.some((line) => line.trim() !== "" && !names.has(line.trim()))
}

/** Another field's paste: Ask may be open over the card this stands in. */
const typedElsewhere = (target: EventTarget | null, form: Element | null) =>
	target instanceof HTMLElement &&
	target.matches("input, textarea, [contenteditable]") &&
	!form?.contains(target)

/** Files pasted, or dropped anywhere on the page. Copied text stays text for its field, and what is pasted
 *  into a field outside this `form` stays there. */
export function useBroughtFiles(form: RefObject<Element | null>, onFiles: (files: File[]) => void) {
	const bring = useEffectEvent((event: Event, data: DataTransfer | null) => {
		const files = filesOf(data)
		if (files.length === 0) return
		event.preventDefault()
		onFiles(files)
	})
	useEffect(() => {
		const paste = (event: ClipboardEvent) => {
			if (typedElsewhere(event.target, form.current) || copiedText(event.clipboardData)) return
			bring(event, event.clipboardData)
		}
		// A tile dragged by accident would come back as a file of its own, a second copy of the photo.
		const start = (event: DragEvent) => {
			if (event.target instanceof HTMLImageElement) event.preventDefault()
		}
		// Without this the browser would leave the app to show the dropped file.
		const over = (event: DragEvent) => {
			if (carriesFiles(event)) event.preventDefault()
		}
		const drop = (event: DragEvent) => bring(event, event.dataTransfer)
		document.addEventListener("paste", paste)
		document.addEventListener("dragstart", start)
		document.addEventListener("dragover", over)
		document.addEventListener("drop", drop)
		return () => {
			document.removeEventListener("paste", paste)
			document.removeEventListener("dragstart", start)
			document.removeEventListener("dragover", over)
			document.removeEventListener("drop", drop)
		}
	}, [form])
}
