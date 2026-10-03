// Buna checkbox: Base UI Checkbox in the native check language (ProgressRing): a round outline in
// label-secondary, checked = the solid affirmative disc with an on-solid check. 44 px hit area.
import { Checkbox as CheckboxPrimitive } from "@base-ui/react/checkbox"
import { cn, type WithClassName } from "../cn"
import { Icon } from "../icons/Icon"

function Checkbox({ className, ...props }: WithClassName<CheckboxPrimitive.Root.Props>) {
	return (
		<CheckboxPrimitive.Root
			data-slot="checkbox"
			className={cn(
				"relative flex size-6 shrink-0 items-center justify-center rounded-capsule border-2 border-label-secondary",
				"transition-[background-color,border-color,scale] duration-(--dur-press) ease-out",
				"after:absolute after:-inset-2.5 active:not-data-disabled:scale-(--press-scale)",
				"data-checked:border-action-affirmative data-checked:bg-action-affirmative data-checked:text-ink-on-solid",
				"data-indeterminate:border-action-affirmative data-indeterminate:bg-action-affirmative data-indeterminate:text-ink-on-solid",
				"data-disabled:cursor-not-allowed data-disabled:opacity-40",
				className,
			)}
			{...props}
		>
			<CheckboxPrimitive.Indicator
				data-slot="checkbox-indicator"
				keepMounted={false}
				className="flex text-footnote"
				render={(indicatorProps, state) => (
					<span {...indicatorProps}>
						<Icon name={state.indeterminate ? "minus" : "check"} />
					</span>
				)}
			/>
		</CheckboxPrimitive.Root>
	)
}

export { Checkbox }
