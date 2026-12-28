// One thing on the list by itself: what it looks like, how much of it, and the dishes it is for. Beside the
// list on the desktop, a sheet on a phone. It is got, or it was there all along and is kept in the pantry:
// those two stay in sight, whatever the dishes push down.
import { useRunAction } from "@/actions"
import { cn } from "@/design-system/cn"
import { IngredientThumb } from "@/design-system/components/IngredientThumb"
import { Icon } from "@/design-system/icons/Icon"
import { HoldOpen } from "@/design-system/presence"
import { Button } from "@/design-system/primitives/button"
import {
	Drawer,
	DrawerContent,
	DrawerFooter,
	DrawerHeader,
	DrawerTitle,
} from "@/design-system/primitives/drawer"
import type { UnitsLens } from "@/domains/measure"
import { dishesOf, isCutOut } from "../bag"
import { useDishPictures } from "../dish-pictures"
import { AISLES, type Grocery } from "../rules"
import { amountText } from "./amount"
import type { Beside } from "./BagCard"
import { RoundDish } from "./DishRings"

/** A finger's button on a phone, the desktop's own size with a mouse. */
const BUTTON = "min-h-14 flex-1 px-lg desktop:min-h-11 desktop:flex-none"

/** Where in the shop it is: what its card is called, over its own name. */
const aisleOf = (line: Grocery) => AISLES.find(({ id }) => id === line.aisle)?.label ?? "Other"

function Picture({ line }: { line: Grocery }) {
	if (!isCutOut(line.imageUrl))
		return <IngredientThumb size={128} category={line.aisle} imageUrl={line.imageUrl} />
	return (
		<img
			src={line.imageUrl}
			alt=""
			className="size-36 [@media(max-height:30rem)]:size-20 object-contain drop-shadow-[0_8px_10px_rgb(0_0_0/.14)]"
		/>
	)
}

interface AboutProps {
	line: Grocery
	lens: UnitsLens
	/** A dish it is for was pressed: its recipe opens. */
	onDish?(): void
}

function For({ line, lens, onDish }: AboutProps) {
	const open = useRunAction("open_recipe")
	const pictures = useDishPictures()
	const dishes = dishesOf(line)
	if (!dishes.length) return null
	return (
		<section className="flex w-full flex-col gap-xs text-left">
			<h4 className="text-subtitle-strong text-label-primary">For</h4>
			<ul>
				{dishes.map(({ id, title }) => {
					const source = line.sources?.find(
						({ origin }) => origin.kind === "recipe" && origin.id === id,
					)
					const amount =
						source?.amount === undefined
							? undefined
							: amountText({ value: source.amount, unit: source.unit }, lens)
					const face = (
						<>
							<RoundDish
								picture={pictures.get(id) ?? pictures.get(title)}
								foods={isCutOut(line.imageUrl) ? [line.imageUrl] : []}
								className="size-12 shrink-0 desktop:size-10"
							/>
							<span className="flex min-w-0 flex-1 flex-col py-sm desktop:flex-row desktop:items-baseline desktop:justify-between desktop:gap-md">
								<span className="line-clamp-2 min-w-0 text-body">{title}</span>
								<span className="tabular shrink-0 text-subtitle text-label-secondary">
									{amount}
								</span>
							</span>
						</>
					)
					const row = "flex min-h-16 w-full items-center gap-md desktop:min-h-13"
					return (
						<li key={id} className="text-label-primary">
							{source ? (
								<button
									type="button"
									onClick={() => {
										onDish?.()
										void open.run({ recipeId: id })
									}}
									className={cn(
										"press-row -mx-sm w-[calc(100%+2*var(--spacing-sm))]! cursor-pointer rounded-row px-sm text-left",
										row,
									)}
								>
									{face}
									<Icon name="chevronRight" size="sm" className="text-label-secondary" />
								</button>
							) : (
								<div className={row}>{face}</div>
							)}
						</li>
					)
				})}
			</ul>
		</section>
	)
}

/** What it is, how much of it and what for. */
function About({ line, lens, onDish }: AboutProps) {
	const amount = amountText(
		line.amount === undefined ? undefined : { value: line.amount, unit: line.unit },
		lens,
	)
	return (
		<>
			<Picture line={line} />
			<div className="flex flex-col gap-xs">
				<h3 className="text-balance text-display text-label-primary">{line.name}</h3>
				{amount ? <p className="tabular text-body text-label-secondary">{amount}</p> : null}
			</div>
			<div className="w-full max-w-100">
				<For {...{ line, lens, onDish }} />
			</div>
		</>
	)
}

function Verbs({ line, onDone }: { line: Grocery; onDone(): void }) {
	const toggle = useRunAction("toggle_shopping_item")
	const have = useRunAction("have_shopping_item")
	const tick = (checked: boolean) => {
		onDone()
		void toggle.run({ itemId: line.id, checked })
	}
	if (line.checked)
		return (
			<Button className={BUTTON} onClick={() => tick(false)}>
				Back on the list
			</Button>
		)
	return (
		<>
			<Button variant="affirmative" className={BUTTON} onClick={() => tick(true)}>
				Got it
			</Button>
			<Button
				className={BUTTON}
				onClick={() => {
					onDone()
					void have.run({ itemId: line.id, name: line.name })
				}}
			>
				Already have it
			</Button>
		</>
	)
}

/** The open line in its place: the card beside the list, or a sheet where there is none. */
export function OpenItem({
	line,
	lens,
	Beside,
	onClose,
}: {
	line: Grocery | undefined
	lens: UnitsLens
	Beside: Beside | undefined
	onClose(): void
}) {
	if (Beside)
		return line ? (
			<Beside title={aisleOf(line)} onClose={onClose}>
				<div
					key={line.id}
					className="flex flex-1 flex-col items-center justify-center gap-xl px-xl pt-lg text-center"
				>
					<About {...{ line, lens }} />
					<div className="sticky bottom-0 flex w-full flex-wrap justify-center gap-sm bg-background pb-xl">
						<Verbs line={line} onDone={onClose} />
					</div>
				</div>
			</Beside>
		) : null
	return (
		<HoldOpen value={line}>
			{(held) => (
				<Drawer open onOpenChange={(open) => !open && onClose()}>
					<DrawerContent data-testid="item-sheet" size="narrow">
						<DrawerHeader>
							<DrawerTitle>{aisleOf(held)}</DrawerTitle>
						</DrawerHeader>
						<div className="flex flex-col items-center gap-xl px-lg pt-lg text-center">
							<About line={held} lens={lens} onDish={onClose} />
						</div>
						<DrawerFooter className="flex-row flex-wrap desktop:flex-row desktop:justify-center">
							<Verbs line={held} onDone={onClose} />
						</DrawerFooter>
					</DrawerContent>
				</Drawer>
			)}
		</HoldOpen>
	)
}
