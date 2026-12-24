// Ask Buna on a phone: a bottom sheet around S8's AskContent. Its own module so the drawer loads
// after first paint (src/shell/deferred.tsx); the desktop panel and the content live in AskHost.tsx.
import { HoldOpen } from "@/design-system/presence"
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/design-system/primitives/drawer"
import { Content, useClose } from "./AskHost"

export function AskSheet({ open }: { open: boolean }) {
	const close = useClose()
	return (
		<HoldOpen value={open}>
			{() => (
				<Drawer
					open
					onOpenChange={(next) => {
						if (!next) close()
					}}
				>
					<DrawerContent className="h-[calc(100dvh-var(--spacing-xxl)*2)]">
						<DrawerHeader>
							<DrawerTitle>Ask Buna</DrawerTitle>
						</DrawerHeader>
						<Content frame="sheet" onClose={close} />
					</DrawerContent>
				</Drawer>
			)}
		</HoldOpen>
	)
}
