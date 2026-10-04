// The palette asked for before its chunk has loaded (⌘K in the first moments after the page draws;
// after-paint.ts). Until it can draw, a hidden field named like the palette's own holds the focus
// and what is typed, so no key lands in the page behind it and Escape still closes. The palette
// then opens with that text and, on close, returns the focus to where it was before ⌘K. Closed
// before it can draw (Escape, ⌘K again, a load that failed), the field gives the focus back too.
import { shellUi, useShellUi } from "./ui-store"

const early = { query: "", returnTo: null as HTMLElement | null }

/** What was typed while the palette loaded (read once, as the palette's first query). */
export function takeEarlyQuery(): string {
	const query = early.query
	early.query = ""
	return query
}

/** Where the focus goes back to when the palette closes, if it opened through this field. */
export function takeEarlyReturn(): HTMLElement | true {
	const element = early.returnTo
	early.returnTo = null
	return element?.isConnected ? element : true
}

/** Takes the focus from wherever it was, remembering that place (once, when the field mounts). */
function holdFocus(node: HTMLInputElement) {
	// StrictMode attaches a ref twice; the second time the field already has the focus.
	if (document.activeElement !== node) {
		const active = document.activeElement
		early.returnTo = active instanceof HTMLElement && active !== document.body ? active : null
		node.focus({ preventScroll: true })
	}
	// The field goes either because the palette loaded (it takes over, and returns the focus itself
	// on close) or because the palette closed first: then the focus goes back from here, unless the
	// person has since put it somewhere else.
	return () => {
		if (shellUi.get().palette) return
		early.query = ""
		const back = takeEarlyReturn()
		const now = document.activeElement
		const held = !now || now === node || now === document.body
		if (held && back !== true) back.focus({ preventScroll: true })
	}
}

export function PaletteEarly() {
	const ui = useShellUi()
	if (!ui.palette) return null
	return (
		<input
			aria-label="Search and commands"
			className="sr-only"
			ref={holdFocus}
			onChange={(event) => {
				early.query = event.target.value
			}}
			onKeyDown={(event) => {
				if (event.key === "Escape") shellUi.close("palette")
			}}
		/>
	)
}
