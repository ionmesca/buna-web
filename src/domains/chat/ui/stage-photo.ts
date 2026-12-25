// Turns a chosen file into the photo Chat sends (native ImportImageNormalizer, through the shared
// encoder in lib/encode-photo). A file that won't decode is refused here, before a byte leaves
// the device.
import { encodePhoto } from "@/lib/encode-photo"
import { type StagedPhoto, type StagingTrouble, screenEncoded, screenFile } from "../photo"

export async function stagePhoto(file: File): Promise<StagedPhoto | StagingTrouble> {
	const early = screenFile(file)
	if (early) return early
	const encoded = await encodePhoto(file)
	if (!encoded) return "unreadable"
	const late = screenEncoded(encoded.blob)
	if (late) {
		URL.revokeObjectURL(encoded.preview)
		return late
	}
	return {
		id: crypto.randomUUID(),
		blob: encoded.blob,
		contentType: "image/jpeg",
		preview: encoded.preview,
	}
}
