// Buna switch: Base UI Switch. On is the selection solid (action-affirmative); off is the separator
// fill inside a placeholder ring (WCAG 1.4.11). The thumb is the
// on-solid ink in both themes, so it stays visible on the dark track. 44 px hit area.
import { Switch as SwitchPrimitive } from "@base-ui/react/switch"
import { cn, type WithClassName } from "../cn"

function Switch({ className, ...props }: WithClassName<SwitchPrimitive.Root.Props>) {
	return (
		<SwitchPrimitive.Root
			data-slot="switch"
			className={cn(
				"group/switch relative inline-flex h-7 w-12 shrink-0 items-center rounded-capsule bg-separator p-0.5",
				// Off: a placeholder-ink ring gives the track a 3:1 boundary on any ground (the native
				// separator fill alone is 1.43:1 on a card). On: the green fill carries it.
				"not-data-checked:shadow-[inset_0_0_0_1px_var(--color-placeholder)]",
				"transition-[background-color] duration-(--dur-color) ease-out",
				"after:absolute after:-inset-x-1 after:-inset-y-2 data-checked:bg-action-affirmative",
				"data-disabled:cursor-not-allowed data-disabled:opacity-40",
				className,
			)}
			{...props}
		>
			<SwitchPrimitive.Thumb
				data-slot="switch-thumb"
				className={cn(
					"pointer-events-none block size-6 rounded-capsule bg-ink-on-solid shadow-card-lift",
					"transition-[translate] duration-(--dur-snappy-press) ease-snappy data-checked:translate-x-5",
				)}
			/>
		</SwitchPrimitive.Root>
	)
}

export { Switch }
