// What Recipe Import takes as files, and what it says when it can't (pure; native
// ImportAttachmentTray's recipeImport policy and ImportViewModel.failUpload). Up to five photos or
// exactly one PDF, never mixed; the server checks the same caps again on the bytes themselves.
import type { PhotoTrouble } from "@/backend"

export const MAX_IMAGES = 5
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024
/** The upload route's own ceiling for one PDF. */
export const MAX_DOCUMENT_BYTES = 18 * 1024 * 1024
export const MAX_TOTAL_BYTES = 25 * 1024 * 1024

export type FileKind = "image" | "document"

/** A photo or a PDF staged in the sheet. Nothing here has left the device. */
export interface StagedFile {
	id: string
	kind: FileKind
	/** The exact bytes that go up (photos already re-encoded as JPEG). */
	blob: Blob
	contentType: string
	/** A PDF's own name, for its tile; photos carry none. */
	name?: string
	/** A photo's small preview (an object URL). */
	preview?: string
}

export type FileRefusal =
	| "tooManyImages"
	| "mixedKinds"
	| "imageTooLarge"
	| "documentTooLarge"
	| "batchTooLarge"
	| "oneDocumentOnly"
	| "unsupportedType"
	| "unreadableImage"

/** One sentence under the strip, about the file just offered (native ImportAttachmentRejection). */
export const REFUSAL_COPY: Record<FileRefusal, string> = {
	tooManyImages: `Up to ${MAX_IMAGES} photos at a time. Remove one to add another.`,
	mixedKinds: "One PDF or a few photos, not both in the same import.",
	imageTooLarge: "That photo is too big to send. Try one taken at a normal size.",
	documentTooLarge: "That PDF is too big to send. Attach just the pages the recipe is on.",
	batchTooLarge: "That's more than Buna can send at once. Remove one and try again.",
	oneDocumentOnly: "One PDF per import. Remove this one to attach a different one.",
	unsupportedType: "Buna reads photos and PDFs. That file is neither.",
	unreadableImage: "That photo wouldn't open. Try a screenshot of it.",
}

/** Why the files never reached the importer (native ImportViewModel.failUpload). */
export const SEND_COPY: Record<PhotoTrouble, string> = {
	signed_out: "Sign in to Buna to import recipes.",
	quota:
		"You've reached today's limit for attached files. Try again tomorrow, or paste a link instead.",
	expired: "Buna couldn't take those files just now. Try again in a moment.",
	unavailable: "Buna couldn't take those files just now. Try again in a moment.",
	refused: "Buna couldn't read that file.",
	unknown: "Buna couldn't send those files. Check your connection and try again.",
}

/** Which kind a picked file is, by what the browser says it is. */
export function kindOf(file: { type: string; name?: string }): FileKind | undefined {
	if (file.type === "application/pdf" || /\.pdf$/i.test(file.name ?? "")) return "document"
	// Some browsers name no type for an iPhone's own photo files.
	if (file.type.startsWith("image/") || /\.(heic|heif)$/i.test(file.name ?? "")) return "image"
	return undefined
}

/** Whether the tray as it stands has room for one more file of this kind. */
export function refusalFor(items: readonly StagedFile[], kind: FileKind): FileRefusal | undefined {
	if (kind === "image") {
		if (items.some((item) => item.kind === "document")) return "mixedKinds"
		return items.length < MAX_IMAGES ? undefined : "tooManyImages"
	}
	const first = items[0]
	if (!first) return undefined
	return first.kind === "image" ? "mixedKinds" : "oneDocumentOnly"
}

/** The caps a prepared file must meet to join, checked again as it lands. */
export function refusalOfPrepared(
	items: readonly StagedFile[],
	file: Pick<StagedFile, "kind" | "blob">,
): FileRefusal | undefined {
	const tray = refusalFor(items, file.kind)
	if (tray) return tray
	const cap = file.kind === "image" ? MAX_IMAGE_BYTES : MAX_DOCUMENT_BYTES
	if (file.blob.size > cap) return file.kind === "image" ? "imageTooLarge" : "documentTooLarge"
	const total = items.reduce((sum, item) => sum + item.blob.size, file.blob.size)
	return total > MAX_TOTAL_BYTES ? "batchTooLarge" : undefined
}

/** Another file can still join. */
export function canAddMore(items: readonly StagedFile[]): boolean {
	const first = items[0]
	return !first || (first.kind === "image" && items.length < MAX_IMAGES)
}

/** The Import button says what it will do with what is attached, photos still being prepared too. */
export function importLabel(items: readonly StagedFile[], waiting = 0): string {
	const count = items.length + waiting
	if (count === 0) return "Import"
	if (items.some((item) => item.kind === "document")) return "Import from PDF"
	return count > 1 ? "Import from photos" : "Import from photo"
}

/** A PDF's name, short and on one line, before it goes anywhere (native StagedAttachment). */
export function cleanName(raw: string): string {
	return raw
		.replace(/[\n/\\]/g, " ")
		.trim()
		.slice(0, 80)
}
