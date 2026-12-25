// What the editor's cards share (native RecipeEditView's sections): one card per section, a hairline
// between rows, and "Add …" as its last row. Every row keeps one leading square and one text edge, so
// names, steps and the add rows line up down the page.
import { type ReactNode, useId, useRef } from "react"
import { cn } from "@/design-system/cn"
import { IconButton } from "@/design-system/components/IconButton"
import { Icon } from "@/design-system/icons/Icon"

export const FIELD_TEXT =
	"w-full min-w-0 text-ellipsis bg-transparent text-body text-label-primary outline-hidden placeholder:text-placeholder"

/** The quiet inner line of a field (primitives/input.tsx), drawn by the row that holds it. */
export const FIELD_ROW = cn(
	"transition-[box-shadow] duration-(--dur-hover) ease-out first:rounded-t-card",
	"has-[:is(input,textarea):focus-visible]:shadow-[inset_0_0_0_1.5px_var(--color-label-secondary)] has-[:is(input,textarea):focus-visible]:duration-0",
	"has-aria-invalid:shadow-[inset_0_0_0_1.5px_var(--color-status-error)]",
)

/** The leading square every row shares: a thumb, a number, a mark or the plus stand centred in it. */
export const LEAD = "grid w-[34px] shrink-0 place-items-center"

export function Section({
	label,
	problem,
	children,
}: {
	label: string
	/** What stops a save here. It shares the label's line, so nothing moves while you type. */
	problem?: string
	children: ReactNode
}) {
	const id = useId()
	return (
		<section aria-labelledby={id} className="flex flex-col gap-sm">
			<div className="flex items-baseline justify-between gap-md px-lg">
				<h2 id={id} className="text-group-label text-label-secondary">
					{label}
				</h2>
				{problem ? (
					<p role="status" className="text-right text-caption text-error-ink">
						{problem}
					</p>
				) : null}
			</div>
			<div className="card-surface flex flex-col">{children}</div>
		</section>
	)
}

export function AddRow({ label, first, onAdd }: { label: string; first: boolean; onAdd(): void }) {
	return (
		<button
			type="button"
			data-add
			onClick={onAdd}
			className={cn(
				"press-row flex min-h-13 w-full items-center gap-md rounded-b-card px-lg text-left text-subtitle text-label-primary outline-offset-[-2px]",
				first ? "rounded-t-card" : "border-divider border-t-(length:--hairline)",
			)}
		>
			<span className={LEAD}>
				<span className="grid size-[26px] place-items-center rounded-full bg-muted">
					<Icon name="add" size="xs" />
				</span>
			</span>
			{label}
		</button>
	)
}

export function RemoveRow({ name, onRemove }: { name: string; onRemove(): void }) {
	return (
		<IconButton
			data-remove
			icon="removeCircle"
			size="adaptive"
			aria-label={`Remove ${name.toLowerCase()}`}
			onClick={onRemove}
			// The glyph, not its room for a finger, ends on the card's margin.
			className="-mr-[13px] text-label-secondary pointer-fine:-mr-[6px]"
		/>
	)
}

export const ROWS = "flex flex-col [&>*+*]:border-divider [&>*+*]:border-t-(length:--hairline)"

/** Keeps the keyboard's place as rows come and go, once React has drawn them. */
export function useRowFocus() {
	const card = useRef<HTMLDivElement>(null)
	const later = (find: (root: HTMLElement) => HTMLElement | null | undefined) =>
		requestAnimationFrame(() => {
			const target = card.current && find(card.current)
			target?.focus()
			if (target instanceof HTMLTextAreaElement)
				target.setSelectionRange(target.value.length, target.value.length)
		})
	const nth = (root: HTMLElement, mark: string, index: number) =>
		root.querySelectorAll<HTMLElement>(mark)[index]
	return {
		card,
		field: (index: number) => later((root) => nth(root, "[data-first]", index)),
		/** After a removal: the row that took its place, else the one before it, else "Add …". */
		removed: (index: number, left: number) =>
			later(
				(root) =>
					nth(root, "[data-remove]", Math.min(index, left - 1)) ?? root.querySelector("[data-add]"),
			),
	}
}
