// The command palette (⌘K): cmdk inside a Base UI Dialog, grouped by phase, listing the actions that
// are available here and need no input (src/actions/palette.ts). It never animates, opened by the
// key or by the search button alike (motion.md §4.3, the Raycast rule). Picking an item runs it as
// source "palette".
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"
import { Command } from "cmdk"
import { useRef, useState, useSyncExternalStore } from "react"
import { paletteItems, useRunner } from "@/actions"
import { useScreenContextStore } from "@/context"
import { Icon } from "@/design-system/icons/Icon"
import { useChatStore } from "@/domains/chat"
import { useVoiceStatus } from "@/domains/voice"
import { Kbd } from "./Kbd"
import { paletteGroups } from "./keys"
import { takeEarlyQuery, takeEarlyReturn } from "./PaletteEarly"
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
			<Command.Empty className="px-md py-lg text-subtitle text-label-secondary">
				Nothing matches that.
			</Command.Empty>
			{groups.map((group) => (
				<Command.Group
					key={group.phase}
					heading={group.heading}
					className="[&_[cmdk-group-heading]]:px-md [&_[cmdk-group-heading]]:pt-sm [&_[cmdk-group-heading]]:pb-xs [&_[cmdk-group-heading]]:text-group-label [&_[cmdk-group-heading]]:text-label-secondary"
				>
					{group.items.map((item) => (
						<Command.Item
							key={item.name}
							value={item.name}
							onSelect={() => pick(item.name)}
							className="flex min-h-(--touch-target) cursor-default items-center gap-sm rounded-chip px-md text-body text-label-primary select-none pointer-fine:min-h-9 data-[selected=true]:bg-muted"
						>
							<span className="min-w-0 flex-1 truncate">{item.title}</span>
							{item.shortcut ? <Kbd shortcut={item.shortcut} /> : null}
						</Command.Item>
					))}
				</Command.Group>
			))}
		</Command.List>
	)
}

export function CommandPalette() {
	const ui = useShellUi()
	// Opened before this chunk had loaded: it starts from what was typed meanwhile (PaletteEarly).
	const [query, setQuery] = useState(takeEarlyQuery)
	const input = useRef<HTMLInputElement>(null)
	return (
		<DialogPrimitive.Root
			open={ui.palette}
			onOpenChange={(open) => {
				if (!open) shellUi.close("palette")
			}}
			onOpenChangeComplete={(open) => {
				if (!open) setQuery("")
			}}
		>
			<DialogPrimitive.Portal>
				<DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-overlay-scrim" />
				<DialogPrimitive.Popup
					initialFocus={input}
					finalFocus={takeEarlyReturn}
					aria-label="Search and commands"
					data-shell="palette"
					className="fixed inset-x-sm top-[max(var(--spacing-lg),env(safe-area-inset-top))] z-50 mx-auto max-w-[40rem] overflow-hidden rounded-panel bg-background text-label-primary shadow-[var(--shadow-hairline),var(--shadow-pop)] outline-none desktop:top-[18dvh]"
				>
					<Command label="Search and commands" shouldFilter={false} loop>
						<div className="flex items-center gap-sm border-b-(length:--hairline) border-divider px-md">
							<Icon name="search" size="sm" className="text-label-secondary" />
							<Command.Input
								ref={input}
								value={query}
								onValueChange={setQuery}
								placeholder="Go to a page or run a command"
								className="h-12 min-w-0 flex-1 bg-transparent text-body text-label-primary outline-hidden placeholder:text-label-secondary"
							/>
							<Kbd shortcut="Esc" />
						</div>
						<Results query={query} />
					</Command>
				</DialogPrimitive.Popup>
			</DialogPrimitive.Portal>
		</DialogPrimitive.Root>
	)
}
