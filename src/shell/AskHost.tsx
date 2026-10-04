// Ask Buna's frames (S8 fills them with AskContent). Desktop: a 384 px panel docked beside the main
// column from 1100 px, floating over its right edge below that; it appears and goes at once (it is
// toggled by a key many times a day). Phone: a bottom sheet. Open while `?ask=1` is in the URL;
// while open, Chat counts as on screen, so success toasts stand down (the reply's receipt speaks).
import { useEffect, useRef } from "react"
import { useRunAction } from "@/actions"
import { cn } from "@/design-system/cn"
import { IconButton } from "@/design-system/components/IconButton"
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/design-system/primitives/drawer"
import type { AskContentProps } from "./slots"
import { useShellSlots } from "./slots-context"
import { shellUi } from "./ui-store"

function Content(props: AskContentProps) {
	const { AskContent } = useShellSlots()
	useEffect(() => shellUi.markChat(), [])
	if (AskContent) return <AskContent {...props} />
	return (
		<div className="grid flex-1 place-content-center gap-xs p-xl text-center">
			<p className="text-row-title text-label-primary">Ask Buna</p>
			<p className="text-subtitle text-label-secondary">Your conversation with Buna shows here.</p>
		</div>
	)
}

function useClose() {
	const { run } = useRunAction("open_ask")
	return () => void run({ open: false })
}

/** Focus moves into the panel when it opens (unless the content already took it, say its composer),
 *  so Esc closes it straight after the A key; on close it goes back where it was. */
function usePanelFocus() {
	const heading = useRef<HTMLHeadingElement>(null)
	useEffect(() => {
		const before = document.activeElement instanceof HTMLElement ? document.activeElement : null
		const panel = heading.current?.closest("aside")
		if (panel && !panel.contains(document.activeElement))
			heading.current?.focus({ preventScroll: true })
		return () => {
			const now = document.activeElement
			const lost = !now || now === document.body || panel?.contains(now)
			if (lost && before?.isConnected) before.focus({ preventScroll: true })
		}
	}, [])
	return heading
}

export function AskPanel() {
	const close = useClose()
	const heading = usePanelFocus()
	return (
		<aside
			aria-label="Ask Buna"
			data-shell="ask-panel"
			onKeyDown={(event) => {
				if (event.key === "Escape" && !event.defaultPrevented) close()
			}}
			className={cn(
				"z-20 flex w-(--ask-panel-width) shrink-0 flex-col bg-background",
				"fixed top-sm right-sm bottom-sm rounded-panel shadow-[var(--shadow-hairline),var(--shadow-pop)]",
				"ask-docked:static ask-docked:h-dvh ask-docked:rounded-none ask-docked:border-l-(length:--hairline) ask-docked:border-divider ask-docked:shadow-none",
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
				<IconButton
					icon="close"
					aria-label="Close Ask Buna"
					register="chrome"
					size="desktop"
					onClick={close}
				/>
			</header>
			<Content frame="panel" onClose={close} />
		</aside>
	)
}

export function AskSheet({ open }: { open: boolean }) {
	const close = useClose()
	return (
		<Drawer
			open={open}
			onOpenChange={(next) => {
				if (!next) close()
			}}
		>
			<DrawerContent className="h-[calc(100dvh-var(--spacing-xxl)*2)]">
				<DrawerHeader>
					<DrawerTitle>Ask Buna</DrawerTitle>
				</DrawerHeader>
				{open ? <Content frame="sheet" onClose={close} /> : null}
			</DrawerContent>
		</Drawer>
	)
}
