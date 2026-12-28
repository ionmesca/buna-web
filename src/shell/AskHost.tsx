// Ask Buna's desktop frame (S8 fills it with AskContent): a 384 px card docked beside the page
// from 1100 px (over a recipe that is open there, at its width), floating over its right edge below that. A press slides it in and out at the
// sheet's pace; a key (it is toggled by one many times a day) shows it at once. A phone has no
// beside: there Ask is the Chat room (src/shell/actions.ts `open_ask`). Open while `?ask=1` is in the
// URL; while open, Chat counts as on screen, so success toasts stand down (the reply's receipt speaks).
import { useEffect, useRef } from "react"
import { useRunAction, useRunner } from "@/actions"
import { cn } from "@/design-system/cn"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import { backTo, useOpener } from "@/design-system/primitives/opener"
import type { AskContentProps } from "./slots"
import { useShellSlots } from "./slots-context"
import { shellUi, useShellUi } from "./ui-store"
import { useArrival } from "./use-arrival"

function Content(props: AskContentProps) {
	const { AskContent } = useShellSlots()
	if (AskContent) return <AskContent {...props} />
	return (
		<div className="grid flex-1 place-content-center gap-xs p-xl text-center">
			<p className="text-row-title text-label-primary">Ask Buna</p>
			<p className="text-subtitle text-label-secondary">Your conversation with Buna shows here.</p>
		</div>
	)
}

/** Focus moves into the panel when it opens (unless the content already took it, say its composer),
 *  so Esc closes it straight after the A key; on close it goes back to what opened it. */
function usePanelFocus(open: boolean) {
	const panel = useRef<HTMLElement>(null)
	const heading = useRef<HTMLHeadingElement>(null)
	const opener = useOpener(open)
	useEffect(() => {
		if (!open) return
		if (!panel.current?.contains(document.activeElement))
			heading.current?.focus({ preventScroll: true })
		const node = panel.current
		const leaves = () => {
			const now = document.activeElement
			const lost = !now || now === document.body || node?.contains(now)
			if (lost) backTo(opener)()?.focus({ preventScroll: true })
		}
		// Once the card it stood over can be reached again (shell.css).
		return () => queueMicrotask(leaves)
	}, [open, opener])
	return { panel, heading }
}

export function AskPanel({ open }: { open: boolean }) {
	const { run } = useRunAction("open_ask")
	const runner = useRunner()
	const { panel, heading } = usePanelFocus(open)
	const { drawn, away } = useArrival(panel, open)
	const { instant } = useShellUi()
	useEffect(() => (open ? shellUi.markChat() : undefined), [open])
	if (!drawn) return null
	const close = () => void run({ open: false })
	return (
		<aside
			ref={panel}
			aria-label="Ask Buna"
			data-shell="ask-panel"
			data-away={away || undefined}
			inert={!open}
			onKeyDown={(event) => {
				if (event.key !== "Escape" || event.defaultPrevented) return
				event.preventDefault()
				void runner.run("open_ask", { open: false }, { source: "keyboard" })
			}}
			// The thread scrolls itself; the panel scrolls only in a window too short for its header,
			// voice pill and composer, so focus reaches Send without scrolling the clipped frame.
			className={cn(
				"z-20 ask-panel flex w-(--ask-panel-width) shrink-0 flex-col overflow-y-auto overscroll-contain bg-background",
				"fixed top-sm right-[calc(var(--spacing-sm)+env(safe-area-inset-right))] bottom-(--content-bottom) rounded-panel shadow-[var(--shadow-hairline),var(--shadow-pop)]",
				"ask-docked:static ask-docked:rounded-card ask-docked:shadow-(--card-line)",
				// Floating it slides over the page; docked the page makes room for it as it comes.
				"transition-[translate,margin] duration-(--dur-sheet) ease-drawer data-away:duration-(--dur-sheet-exit) motion-reduce:transition-none",
				"data-away:translate-x-[calc(100%+var(--spacing-xl)+env(safe-area-inset-right))] ask-docked:data-away:translate-x-[calc(100%+1.5rem)] ask-docked:data-away:-me-[calc(var(--ask-panel-width)+var(--spacing-sm))]",
				instant && "transition-none",
			)}
		>
			<header className="flex h-(--header-height) shrink-0 items-center gap-xs px-md">
				<h2
					ref={heading}
					tabIndex={-1}
					className="flex-1 text-subtitle-strong text-label-primary outline-none"
				>
					Ask Buna
				</h2>
				<Button
					variant="chrome"
					size="icon"
					aria-label="Close Ask Buna"
					className="text-label-secondary shadow-hairline pointer-fine:size-(--icon-button)"
					onClick={close}
				>
					<Icon name="close" size="sm" />
				</Button>
			</header>
			<Content frame="panel" onClose={close} />
		</aside>
	)
}
