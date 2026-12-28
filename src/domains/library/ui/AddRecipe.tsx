// Adding a recipe: the card beside the Library, or a sheet where there is no room for one. A link or many,
// photos or a PDF, the recipe in words, or Buna asked for one; under them what is on its way in, with what
// each still needs, and what was saved this week. It stays as things go in, so the next link has its field.
import { type RefObject, useEffect, useRef, useState } from "react"
import { useDesktopFrame } from "@/design-system/frame"
import { HoldOpen } from "@/design-system/presence"
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/design-system/primitives/drawer"
import { backTo, useOpener } from "@/design-system/primitives/opener"
import { AddedRecipes } from "./AddedRecipes"
import { AddForm, useAddForm } from "./AddForm"
import type { LeaveGuard } from "./review-guards"
import type { Card } from "./SurpriseMe"
import { WriteSheet, type Writing } from "./WriteSheet"

const TITLE = "Add a recipe"

export interface AddRecipeProps {
	open: boolean
	/** A review opened from it is up: the sheet stands aside for it, the card stays behind it. */
	aside?: boolean
	/** The shell's card beside the page, where there is room for one. */
	Card?: Card
	onClose(): void
	/** Opens an import's review. */
	onReview(jobId: string): void
	/** Reads a recipe beside the page, where there is room. */
	onRead?(recipeId: string): void
	/** Held by the route's blocker: asked before Back or a link leaves a recipe half told. */
	leaveGuard?: LeaveGuard
}

export function AddRecipe({ open, ...rest }: AddRecipeProps) {
	return <HoldOpen value={open}>{() => <OpenAdd open={open} {...rest} />}</HoldOpen>
}

/** A card has no focus of its own as a sheet does: its field takes it, and gives it back as the card goes.
 *  `covered`: a sheet stands over it and has the focus, as when a window is made wide again. */
function useCardFocus(open: boolean, field: RefObject<HTMLElement | null>, covered: boolean) {
	const opener = useOpener(open)
	const under = useRef(covered)
	under.current = covered
	useEffect(() => {
		if (!open) return
		if (!under.current) field.current?.focus({ preventScroll: true })
		return () => {
			if (document.activeElement === document.body) backTo(opener)()?.focus({ preventScroll: true })
		}
	}, [open, field, opener])
}

function OpenAdd({ open, aside = false, Card, onClose, leaveGuard, ...opens }: AddRecipeProps) {
	// Here, over the card and the sheet: a window made narrow keeps what was pasted.
	const form = useAddForm(open)
	const desktop = useDesktopFrame()
	const [writing, setWriting] = useState<Writing | null>(null)
	const covered = aside || writing !== null
	useCardFocus(open && Card !== undefined, form.field, covered)
	const content = (
		<>
			<AddForm form={form} onWrite={() => setWriting({ mode: "text" })} />
			<AddedRecipes
				{...opens}
				onText={(sourceUrl) => setWriting({ mode: "caption", sourceUrl })}
				onPhoto={form.photosFor}
			/>
		</>
	)
	return (
		<>
			{Card ? (
				open ? (
					<Card title={TITLE} onClose={onClose}>
						<div className="flex flex-col gap-xxl px-lg pt-sm pb-xxl">{content}</div>
					</Card>
				) : null
			) : (
				// One sheet at a time: it stands aside for the words or the review, and is back after them.
				<Drawer open={open && !covered} onOpenChange={(next) => !next && !covered && onClose()}>
					<DrawerContent initialFocus={desktop ? form.field : undefined}>
						<DrawerHeader>
							<DrawerTitle>{TITLE}</DrawerTitle>
						</DrawerHeader>
						<div className="flex flex-col gap-xxl pb-sm">{content}</div>
					</DrawerContent>
				</Drawer>
			)}
			<WriteSheet writing={writing} onClose={() => setWriting(null)} leaveGuard={leaveGuard} />
		</>
	)
}
