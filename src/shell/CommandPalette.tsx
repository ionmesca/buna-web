// The command palette (⌘K): cmdk inside a UI SDK Dialog, grouped by phase, listing the actions that
// are available here and need no input (src/actions/palette.ts), then what the Library holds by that
// name (PaletteLibrary). It never animates, opened by the
// key or by the search button alike (motion.md §4.3, the Raycast rule). Picking an item runs it as
// source "palette".
import { Dialog, DialogBackdrop, DialogContent } from "@ui-sdk/react/dialog"
import { Command } from "cmdk"
import { useRef, useState, useSyncExternalStore } from "react"
import { paletteItems, useRunner } from "@/actions"
import { useScreenContextStore } from "@/context"
import { Icon } from "@/design-system/icons/Icon"
import { overPage } from "@/design-system/primitives/over-page"
import { usePageAway } from "@/design-system/primitives/page-away"
import { useChatStore } from "@/domains/chat"
import { useVoiceStatus } from "@/domains/voice"
import { Kbd } from "./Kbd"
import { paletteGroups } from "./keys"
import { takeEarlyQuery, takeEarlyReturn } from "./PaletteEarly"
import { PALETTE_GROUP, PALETTE_ROW, PaletteLibrary } from "./PaletteLibrary"
import { shellUi, useShellUi } from "./ui-store"

const SELF = "open_palette"

function Results({ query }: { query: string }) {
	const runner = useRunner()
	const screen = useScreenContextStore()
	// Availability reads these same live stores. Re-evaluate while the palette is open, even
	// when the person leaves the query alone as a reply finishes or a call changes state.
	const chat = useChatStore()
	useSyncExternalStore(chat.subscribe, chat.read, chat.read)
	useVoiceStatus()
	const items = paletteItems(runner.registry, { screen, query }).filter(
		(item) => item.name !== SELF,
	)
	const groups = paletteGroups(items)
	const pick = (name: string) => {
		shellUi.close("palette")
		void runner.run(name, {}, { source: "palette" })
	}
	return (
		<Command.List className="max-h-[min(60dvh,26rem)] overflow-y-auto overscroll-contain p-xs">
			{groups.map((group) => (
				<Command.Group key={group.phase} heading={group.heading} className={PALETTE_GROUP}>
					{group.items.map((item) => (
						<Command.Item
							key={item.name}
							value={item.name}
							onSelect={() => pick(item.name)}
							className={PALETTE_ROW}
						>
							<span className="min-w-0 flex-1 truncate">{item.title}</span>
							{item.shortcut ? <Kbd shortcut={item.shortcut} /> : null}
						</Command.Item>
					))}
				</Command.Group>
			))}
			{query.trim() ? <PaletteLibrary query={query} /> : null}
		</Command.List>
	)
}

export function CommandPalette() {
	const ui = useShellUi()
	// Opened before this chunk had loaded: it starts from what was typed meanwhile (PaletteEarly).
	const [query, setQuery] = useState(takeEarlyQuery)
	const input = useRef<HTMLInputElement>(null)
	usePageAway(ui.palette)
	return (
		<Dialog
			container={overPage()}
			modal="trap-focus"
			open={ui.palette}
			onOpenChange={(open) => {
				if (!open) shellUi.close("palette")
			}}
			onOpenChangeComplete={(open) => {
				if (!open) setQuery("")
			}}
		>
			<DialogBackdrop className="fixed inset-0 size-full bg-overlay-scrim" />
			<DialogContent
				initialFocus={() => input.current}
				finalFocus={takeEarlyReturn}
				aria-label="Search and commands"
				data-shell="palette"
				data-over=""
				className="fixed inset-x-sm top-[max(var(--spacing-lg),env(safe-area-inset-top))] bottom-auto mx-auto max-w-[40rem] overflow-hidden rounded-panel bg-background text-label-primary shadow-[var(--shadow-hairline),var(--shadow-pop)] outline-none desktop:top-[18dvh]"
			>
				<Command label="Search and commands" shouldFilter={false} loop>
					<div className="flex items-center gap-sm border-b-(length:--hairline) border-divider px-md">
						<Icon name="search" size="sm" className="text-label-secondary" />
						<Command.Input
							ref={input}
							value={query}
							onValueChange={setQuery}
							placeholder="Search recipes, pages and commands"
							className="h-12 min-w-0 flex-1 bg-transparent text-body text-label-primary outline-hidden placeholder:text-label-secondary"
						/>
						<Kbd shortcut="Esc" />
					</div>
					<Results query={query} />
				</Command>
			</DialogContent>
		</Dialog>
	)
}
