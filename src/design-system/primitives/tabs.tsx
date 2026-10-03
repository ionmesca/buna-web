// Buna tabs: Base UI Tabs as the native in-content selection pill (SplitTabBar): text tabs, the
// active one on a neutral muted pill that slides between them (snappy; jumps under reduced motion).
import { Tabs as TabsPrimitive } from "@base-ui/react/tabs"
import { cn, type WithClassName } from "../cn"

function Tabs({ className, ...props }: WithClassName<TabsPrimitive.Root.Props>) {
	return (
		<TabsPrimitive.Root
			data-slot="tabs"
			className={cn("flex flex-col gap-lg", className)}
			{...props}
		/>
	)
}

function TabsList({ className, children, ...props }: WithClassName<TabsPrimitive.List.Props>) {
	return (
		<TabsPrimitive.List
			data-slot="tabs-list"
			className={cn("relative isolate inline-flex w-fit items-center gap-xs", className)}
			{...props}
		>
			{children}
			<TabsPrimitive.Indicator
				data-slot="tabs-indicator"
				className={cn(
					"absolute top-(--active-tab-top) left-(--active-tab-left) -z-10 h-(--active-tab-height) w-(--active-tab-width)",
					"rounded-capsule bg-muted transition-[left,width] duration-(--dur-snappy-selection) ease-snappy",
					"motion-reduce:transition-none",
				)}
			/>
		</TabsPrimitive.List>
	)
}

function TabsTrigger({ className, ...props }: WithClassName<TabsPrimitive.Tab.Props>) {
	return (
		<TabsPrimitive.Tab
			data-slot="tabs-trigger"
			className={cn(
				"inline-flex min-h-(--touch-target) items-center justify-center gap-xs rounded-capsule px-lg pointer-fine:min-h-8",
				"text-tab whitespace-nowrap text-label-secondary transition-[color] duration-(--dur-color) ease-out",
				"hover:text-label-primary data-active:text-label-primary",
				"data-disabled:cursor-not-allowed data-disabled:opacity-40",
				className,
			)}
			{...props}
		/>
	)
}

function TabsContent({ className, ...props }: WithClassName<TabsPrimitive.Panel.Props>) {
	return (
		<TabsPrimitive.Panel
			data-slot="tabs-content"
			className={cn("flex-1 outline-offset-4", className)}
			{...props}
		/>
	)
}

export { Tabs, TabsContent, TabsList, TabsTrigger }
