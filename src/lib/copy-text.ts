/** A self-hosted Buna may be served over plain http on a home network, where the clipboard API is
 *  missing: the older copy command still works there, from inside the open sheet (its focus trap would
 *  take the focus back from a field anywhere else). */
function copyByHand(text: string): boolean {
	const field = document.createElement("textarea")
	field.value = text
	field.setAttribute("readonly", "")
	field.style.position = "fixed"
	field.style.opacity = "0"
	const place = document.querySelector("[role=dialog]") ?? document.body
	place.append(field)
	field.select()
	try {
		return document.execCommand("copy")
	} catch {
		return false
	} finally {
		field.remove()
	}
}

/** Puts text on the clipboard; false when the browser refuses both ways. */
export async function writeClipboard(text: string): Promise<boolean> {
	try {
		await navigator.clipboard.writeText(text)
		return true
	} catch {
		return copyByHand(text)
	}
}
