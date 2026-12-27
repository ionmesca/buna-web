// The Shortcuts sheet (?): every key the app answers to, read from the actions' own `shortcut`
// fields so the sheet cannot drift from the listener. Single letters can be turned off here
// (WCAG 2.1.4); ⌘K and Esc always work.
import { shortcutTable, useRunAction, useRunner } from "@/actions"
import { useAssistant } from "@/backend"
import { Button } from "@/design-system/primitives/button"
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@/design-system/primitives/dialog"
import { Kbd } from "./Kbd"
import { useShellPreferences } from "./preferences"
import { shellUi, useShellUi } from "./ui-store"

interface Row {
	label: string
	keys: string[]
	/** Works even with single letters off. */
	always?: boolean
}

function Group({ title, rows, singleKeys }: { title: string; rows: Row[]; singleKeys: boolean }) {
	return (
		<section className="flex flex-col gap-xs">
			<h3 className="text-group-label text-label-secondary">{title}</h3>
			<ul className="flex flex-col">
				{rows.map((row) => (
					<li
						key={row.label}
						data-off={!singleKeys && !row.always ? "" : undefined}
						className="flex min-h-9 items-center gap-md text-body text-label-primary data-off:text-label-secondary"
					>
						<span className="min-w-0 flex-1">{row.label}</span>
						<span className="flex gap-xs">
							{row.keys.map((key) => (
								<Kbd key={key} shortcut={key} spoken />
							))}
						</span>
					</li>
				))}
			</ul>
		</section>
	)
}

function useRows() {
	const runner = useRunner()
	const assistant = useAssistant()
	const title = (name: string) => runner.registry.get(name)?.title ?? name
	const table = shortcutTable(runner.registry).filter((binding) => binding.scope === "global")
	const keyOf = (name: string) => table.find((binding) => binding.name === name)?.key
	const row = (name: string, label = title(name)): Row[] => {
		const key = keyOf(name)
		return key ? [{ label, keys: [key], always: key.startsWith("mod+") }] : []
	}
	const anywhere = [
		...row("open_palette"),
		...row("open_plus"),
		{ label: "Then pick a tile", keys: ["1–4"] },
		...(assistant ? row("open_ask") : []),
		...row("fold_sidebar"),
		...row("show_shortcuts", "This sheet"),
		{ label: "Next recipe", keys: ["↓"], always: true },
		{ label: "Close", keys: ["Esc"], always: true },
	]
	const goTo = table
		.filter((binding) => runner.registry.get(binding.name)?.phase === "orient")
		.map((binding) => ({ label: title(binding.name), keys: [binding.key] }))
	return { anywhere, goTo }
}

export function ShortcutsSheet() {
	const ui = useShellUi()
	const { singleKeys } = useShellPreferences()
	const toggle = useRunAction("set_single_letter_shortcuts")
	const { anywhere, goTo } = useRows()
	return (
		<Dialog
			open={ui.shortcuts}
			onOpenChange={(open) => {
				if (!open) shellUi.close("shortcuts")
			}}
		>
			<DialogContent
				data-shell="shortcuts"
				size="wide"
				className={ui.instant ? "duration-0" : undefined}
			>
				<DialogHeader>
					<DialogTitle>Keyboard shortcuts</DialogTitle>
					<DialogDescription>
						{singleKeys
							? "Single letters work when you aren't typing."
							: "Single-letter shortcuts are off."}
					</DialogDescription>
				</DialogHeader>
				<div className="grid gap-lg desktop:grid-cols-2">
					<Group title="Anywhere" rows={anywhere} singleKeys={singleKeys} />
					<Group title="Go to" rows={goTo} singleKeys={singleKeys} />
				</div>
				<div className="flex justify-end">
					<Button
						variant="ordinary"
						size="sm"
						onClick={() => void toggle.run({ enabled: !singleKeys })}
					>
						{singleKeys ? "Turn off single letters" : "Turn on single letters"}
					</Button>
				</div>
			</DialogContent>
		</Dialog>
	)
}
