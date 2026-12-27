// Buna tabs: UI SDK Tabs as the native in-content selection pill (SplitTabBar): text tabs, the
// active one on a neutral muted pill that slides between them (snappy; jumps under reduced motion).
import {
	TabsIndicator,
	TabsPanel,
	Tabs as TabsPrimitive,
	TabsList as TabsPrimitiveList,
	TabsTab,
} from "@ui-sdk/react/tabs"
import type { ComponentProps, ReactNode } from "react"
import { cn, type WithClassName } from "../cn"

function Tabs({ className, ...props }: WithClassName<ComponentProps<typeof TabsPrimitive>>) {
	return <TabsPrimitive className={cn("flex flex-col gap-lg", className)} {...props} />
}

function TabsList({
	className,
	children,
	...props
}: Omit<WithClassName<ComponentProps<typeof TabsPrimitiveList>>, "children"> & {
	children?: ReactNode
}) {
	return (
		<TabsPrimitiveList
			className={cn("relative isolate inline-flex w-fit items-center gap-xs", className)}
			{...props}
		>
			{children}
			<TabsIndicator
				className={cn(
					"absolute top-(--active-tab-top) left-(--active-tab-left) -z-10 h-(--active-tab-height) w-(--active-tab-width)",
					"rounded-capsule bg-muted transition-[left,width] duration-(--dur-snappy-selection) ease-snappy",
					"motion-reduce:transition-none",
				)}
			/>
		</TabsPrimitiveList>
	)
}

function TabsTrigger({ className, ...props }: WithClassName<ComponentProps<typeof TabsTab>>) {
	return (
		<TabsTab
			className={cn(
				"inline-flex min-h-(--touch-target) items-center justify-center gap-xs rounded-capsule px-lg pointer-fine:min-h-8",
				"text-tab whitespace-nowrap text-label-secondary transition-[color] duration-(--dur-color) ease-out",
				"hover:text-label-primary data-selected:text-label-primary",
				"data-disabled:cursor-not-allowed data-disabled:opacity-40",
				className,
			)}
			{...props}
		/>
	)
}

function TabsContent({ className, ...props }: WithClassName<ComponentProps<typeof TabsPanel>>) {
	return <TabsPanel className={cn("flex-1 outline-offset-4", className)} {...props} />
}

export { Tabs, TabsContent, TabsList, TabsTrigger }
