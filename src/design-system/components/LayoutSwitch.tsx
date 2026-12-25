// List or Grid as two icons in one muted track (Plan's and the Library's one switch): the shown
// layout is pressed, on a card face with its glyph filled. Each names itself to a resting pointer.
import { cn } from "../cn"
import { Icon, type IconName } from "../icons/Icon"

export type Layout = "list" | "grid"

const LAYOUTS: readonly { value: Layout; label: string; icon: IconName }[] = [
	{ value: "list", label: "List", icon: "list" },
	{ value: "grid", label: "Grid", icon: "apps" },
]

export function LayoutSwitch({
	value,
	onValueChange,
	className,
}: {
	value: Layout
	onValueChange(value: Layout): void
	className?: string
}) {
	return (
		<fieldset
			className={cn(
				"flex shrink-0 items-center gap-0.5 rounded-[calc(var(--radius-chip)+2px)] bg-muted p-0.5",
				className,
			)}
		>
			<legend className="sr-only">Layout</legend>
			{LAYOUTS.map((layout) => {
				const on = layout.value === value
				return (
					<button
						key={layout.value}
						type="button"
						aria-pressed={on}
						aria-label={layout.label}
						data-tip=""
						onClick={() => onValueChange(layout.value)}
						className={cn(
							"press-scale grid size-(--touch-target) place-items-center rounded-chip outline-offset-2 pointer-fine:size-(--icon-button)",
							on ? "card-surface text-label-primary" : "hover-wash text-label-secondary",
						)}
					>
						<Icon name={layout.icon} size="sm" active={on} />
					</button>
				)
			})}
		</fieldset>
	)
}
