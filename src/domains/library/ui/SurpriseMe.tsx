// The fortune cookie: Buna picks the dinner. It stands beside the search and the funnel, and opens on one of
// the recipes they leave, in the card beside the list or in a sheet; Another one breaks it again.
import { type ComponentType, type ReactNode, useCallback, useRef, useState } from "react"
import { useRunAction } from "@/actions"
import { cn } from "@/design-system/cn"
import { ROUND } from "@/design-system/components/IconButton"
import { Thumb } from "@/design-system/components/Thumb"
import { HoldOpen } from "@/design-system/presence"
import { Button } from "@/design-system/primitives/button"
import {
	Drawer,
	DrawerContent,
	DrawerFooter,
	DrawerHeader,
	DrawerTitle,
} from "@/design-system/primitives/drawer"
import { useClosedWhenHidden } from "@/design-system/when-hidden"
import { useFocusBack } from "@/lib/focus-kept"
import { metaLine } from "../browse"
import { surprise } from "../tonight"
import type { LibraryRecipe } from "../types"

const NAME = "Surprise me"

/** The shell's card beside the page. */
export type Card = ComponentType<{ title: string; onClose?(): void; children: ReactNode }>

const SHADOW = "drop-shadow-[0_8px_8px_rgb(60_40_20/.18)]"

function Half({ side, className }: { side: "left" | "right"; className?: string }) {
	return (
		<img
			src={`/art/still-lifes/cookie-${side}.webp`}
			alt=""
			className={cn("w-auto shrink-0", SHADOW, className)}
		/>
	)
}

export interface SurpriseMeProps {
	onPress(): void
	/** It lies open: closed again, it has the keyboard. */
	open: boolean
	/** One recipe or none is left: nothing to pick from. */
	disabled: boolean
}

export function SurpriseMe({ onPress, open, disabled }: SurpriseMeProps) {
	const place = useRef<HTMLSpanElement>(null)
	useFocusBack(place, open ? "cookie" : null)
	return (
		<span ref={place} className="contents">
			<button
				type="button"
				data-opens="cookie"
				data-tip=""
				aria-label={NAME}
				disabled={disabled}
				onClick={onPress}
				className={cn(
					ROUND,
					"relative isolate grid size-(--touch-target) shrink-0 cursor-pointer place-items-center rounded-full outline-offset-2 disabled:cursor-default disabled:opacity-40 desktop:size-8",
				)}
			>
				<img src="/art/still-lifes/cookie-whole.webp" alt="" className="w-7.5 desktop:w-5.5" />
			</button>
		</span>
	)
}

/** Which dish the cookie holds, and the next one. It shows none twice until it has shown them all. */
export function useSurprise(recipes: LibraryRecipe[], from: LibraryRecipe[]) {
	const [seen, setSeen] = useState<readonly string[]>([])
	const [open, setOpen] = useState(false)
	useClosedWhenHidden(setOpen)
	const next = () => {
		const dish = surprise(from, seen, Date.now())
		if (!dish) return
		setSeen([...seen, dish.id])
		setOpen(true)
	}
	return {
		dish: open ? recipes.find(({ id, archived }) => id === seen.at(-1) && !archived) : undefined,
		next: from.some(({ id }) => id !== seen.at(-1)) ? next : undefined,
		close: useCallback(() => setOpen(false), []),
	}
}

const BREAK =
	"h-32 transition-[rotate,translate] duration-(--dur-snappy-celebrate) ease-snappy motion-reduce:transition-none"
const COMES = cn(
	"transition-[opacity,translate] delay-150 duration-(--dur-snappy-celebrate) ease-out motion-reduce:transition-none",
	"starting:translate-y-(--rise-md) starting:opacity-0",
)

function Broken({ dish }: { dish: LibraryRecipe }) {
	return (
		<>
			<div className="flex w-full max-w-100 items-center justify-between gap-md">
				<Half
					side="left"
					className={cn(BREAK, "-rotate-16 starting:translate-x-16 starting:rotate-0")}
				/>
				<h3 className={cn("min-w-0 flex-1 text-balance text-heading text-label-primary", COMES)}>
					{dish.title}
				</h3>
				<Half
					side="right"
					className={cn(BREAK, "rotate-16 starting:-translate-x-16 starting:rotate-0")}
				/>
			</div>
			<div className={cn("flex w-full max-w-100 flex-col gap-md", COMES)}>
				{dish.imageUrl ? (
					<Thumb
						src={dish.imageUrl}
						alt=""
						pale={dish.drawn}
						soon
						radius="card"
						className="aspect-[4/3] h-auto max-h-[34dvh] w-full"
					/>
				) : null}
				<p className="text-body text-label-secondary">{metaLine(dish)}</p>
			</div>
		</>
	)
}

interface SurpriseProps {
	dish: LibraryRecipe | undefined
	/** Another one; absent when there is no other. */
	next?(): void
	onClose(): void
	/** Reads the recipe beside the list, where there is room. */
	onRead?(recipeId: string): void
	Card?: Card
}

function Verbs({ dish, next, onRead, onClose, Card }: SurpriseProps & { dish: LibraryRecipe }) {
	const open = useRunAction("open_recipe")
	const have = () => {
		if (!Card) onClose()
		if (onRead) onRead(dish.id)
		else void open.run({ recipeId: dish.id })
	}
	const size = "min-h-12 max-desktop:flex-1 desktop:min-h-11 desktop:min-w-35"
	return (
		<>
			<Button variant="affirmative" className={size} onClick={have}>
				Let's have that
			</Button>
			{next ? (
				<Button className={size} onClick={next}>
					Another one
				</Button>
			) : null}
		</>
	)
}

/** The broken cookie in its place: the card beside the list, or a sheet where there is none. */
export function Surprise(props: SurpriseProps) {
	const { dish, onClose, Card } = props
	if (Card)
		return dish ? (
			<Card title={NAME} onClose={onClose}>
				<div className="flex flex-1 flex-col items-center justify-center gap-lg px-xl pt-lg text-center">
					<Broken key={dish.id} dish={dish} />
					<div className="sticky bottom-0 flex w-full flex-wrap justify-center gap-sm bg-background pt-sm pb-xl">
						<Verbs {...props} dish={dish} />
					</div>
				</div>
			</Card>
		) : null
	return (
		<HoldOpen value={dish}>
			{(held) => (
				<Drawer open onOpenChange={(open) => !open && onClose()}>
					<DrawerContent size="narrow">
						<DrawerHeader>
							<DrawerTitle>{NAME}</DrawerTitle>
						</DrawerHeader>
						<div className="flex flex-col items-center gap-lg px-lg pt-sm text-center">
							<Broken key={held.id} dish={held} />
						</div>
						<DrawerFooter className="flex-row flex-wrap desktop:flex-row desktop:justify-center">
							<Verbs {...props} dish={held} />
						</DrawerFooter>
					</DrawerContent>
				</Drawer>
			)}
		</HoldOpen>
	)
}
