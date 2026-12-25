// Buna dialog: the one sheet (drawer.tsx) at the width of a question or a short form. Below 700 px
// it is the same bottom sheet as every other; on desktop a dialog, 448 px wide unless the caller
// asks for `size="wide"`.
import {
	Drawer as Dialog,
	DrawerClose as DialogClose,
	DrawerDescription as DialogDescription,
	DrawerFooter as DialogFooter,
	DrawerHeader as DialogHeader,
	DrawerTitle as DialogTitle,
	DrawerTrigger as DialogTrigger,
	DrawerContent,
	type DrawerContentProps,
} from "./drawer"

function DialogContent(props: DrawerContentProps) {
	return <DrawerContent size="narrow" {...props} />
}

export {
	Dialog,
	DialogClose,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
}
