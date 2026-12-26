// Recipe Import's file caps (native ImportAttachmentTray): up to five photos or one PDF, never
// mixed, each under its size, the whole under 25 MB; and the button says what it will import.
import { expect, test } from "vitest"
import {
	canAddMore,
	cleanName,
	importLabel,
	kindOf,
	MAX_IMAGE_BYTES,
	refusalFor,
	refusalOfPrepared,
	type StagedFile,
} from "./attachments"

const file = (kind: StagedFile["kind"], bytes = 10, name?: string): StagedFile => ({
	id: crypto.randomUUID(),
	kind,
	blob: new Blob([new Uint8Array(bytes)]),
	contentType: kind === "image" ? "image/jpeg" : "application/pdf",
	...(name ? { name } : {}),
})
const photos = (count: number) => Array.from({ length: count }, () => file("image"))

test("knows a photo and a PDF, and nothing else", () => {
	expect(kindOf({ type: "image/heic" })).toBe("image")
	expect(kindOf({ type: "", name: "IMG_0412.HEIC" })).toBe("image")
	expect(kindOf({ type: "application/pdf" })).toBe("document")
	expect(kindOf({ type: "", name: "Soup.PDF" })).toBe("document")
	expect(kindOf({ type: "text/plain", name: "notes.txt" })).toBeUndefined()
})

test("up to five photos or one PDF, never both", () => {
	expect(refusalFor(photos(4), "image")).toBeUndefined()
	expect(refusalFor(photos(5), "image")).toBe("tooManyImages")
	expect(refusalFor(photos(1), "document")).toBe("mixedKinds")
	expect(refusalFor([file("document")], "image")).toBe("mixedKinds")
	expect(refusalFor([file("document")], "document")).toBe("oneDocumentOnly")
	expect(canAddMore(photos(4))).toBe(true)
	expect(canAddMore(photos(5))).toBe(false)
	expect(canAddMore([file("document")])).toBe(false)
})

test("a file that grew too big, or a batch past 25 MB, is refused as it lands", () => {
	expect(refusalOfPrepared([], file("image", MAX_IMAGE_BYTES + 1))).toBe("imageTooLarge")
	expect(refusalOfPrepared([], file("document", 19 * 1024 * 1024))).toBe("documentTooLarge")
	const heavy = [file("image", 9 * 1024 * 1024), file("image", 9 * 1024 * 1024)]
	expect(refusalOfPrepared(heavy, file("image", 8 * 1024 * 1024))).toBe("batchTooLarge")
	expect(refusalOfPrepared(heavy, file("image", 1024))).toBeUndefined()
})

test("the button and the tiles say what is attached", () => {
	expect(importLabel([])).toBe("Import")
	expect(importLabel(photos(1))).toBe("Import from photo")
	expect(importLabel(photos(3))).toBe("Import from photos")
	expect(importLabel([file("document")])).toBe("Import from PDF")
	expect(cleanName(" a/b\\c\nd.pdf ")).toBe("a b c d.pdf")
})
