// Asking without leaving the step (decision 2027-01-02-cook-asks-here): the same question and answer as in
// Chat, over the step on a phone, in place of the ingredients beside the steps on a desktop. Asked about a
// step or about one ingredient; the ingredient is first shown close up. What is asked carries where the
// person is, so "can I swap this?" has an answer.
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react"
import type { CookRecipe, CookStep } from "@/backend/schemas/cook"
import { cn } from "@/design-system/cn"
import { IconButton } from "@/design-system/components/IconButton"
import { IngredientThumb } from "@/design-system/components/IngredientThumb"
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/design-system/primitives/drawer"
import { AskContent, type AskContentProps } from "@/domains/chat"
import type { UnitsLens } from "@/domains/measure"
import { ingredientsOf, placeInWords, placeName, placeOf } from "../parts"
import { IngredientDetail } from "./IngredientDetail"
import { ingredientName } from "./ingredients"
import type { AskAt, CookAsk as Asking } from "./useCookAsk"

export interface CookAskProps {
	recipe: CookRecipe
	lens: UnitsLens
	scale: number
	servings: number | undefined
	/** The step on screen; a question that is talked about may stand at an earlier one. */
	current: number
	ask: Asking
}

type Place = NonNullable<AskContentProps["place"]>

/** What people ask at a step. One that waits for something is one to look at. */
const stepAsks = (step: CookStep | undefined): Place["asks"] => [
	...(step?.timers.length || step?.timerMinutes
		? [{ id: "done", says: "Is it done?", icon: "camera", photo: true } as const]
		: []),
	{ id: "how", says: "How do I do this?", icon: "chatDots" },
	{ id: "wrong", says: "Something looks wrong", icon: "warning" },
]
const INGREDIENT_ASKS: Place["asks"] = [
	{ id: "swap", says: "I don't have this", icon: "swap" },
	{ id: "wrong", says: "This looks wrong", icon: "warning" },
]

/** Inside a sentence: "Ask about white sugar". A name that starts in capitals keeps them. */
const lowered = (name: string) =>
	/^\p{Lu}\p{Ll}/u.test(name) ? name.charAt(0).toLowerCase() + name.slice(1) : name

function usePlace(props: CookAskProps, at: AskAt, list: ReactNode): Place {
	const { recipe, lens, scale, servings, current, ask } = props
	const { step, ingredient } = at
	const about = useMemo(
		() => ({
			recipeId: recipe._id,
			step,
			...(ingredient === undefined ? {} : { ingredient }),
			...(servings ? { servings } : {}),
			...(lens === "original" ? {} : { units: lens }),
		}),
		[recipe._id, step, ingredient, servings, lens],
	)
	const ing = ingredient === undefined ? undefined : recipe.ingredients[ingredient]
	return {
		about,
		ask: ing
			? `Ask about ${lowered(ingredientName(ing))}`
			: step === current
				? "Ask about this step"
				: `Ask about ${placeInWords(placeOf(recipe.steps, step))}`,
		asks: ing ? INGREDIENT_ASKS : stepAsks(recipe.steps[step]),
		onTalking: ask.onTalking,
		focus: ing ? undefined : ask.opened,
		intro:
			ingredient === undefined ? (
				list
			) : (
				<IngredientDetail recipe={recipe} at={{ ...at, ingredient }} lens={lens} scale={scale} />
			),
	}
}

/** The foods it is about, and where it is: "Crust, step 2", or the ingredient once it is talked about. */
function useAbout({ recipe, ask }: CookAskProps, at: AskAt) {
	const foods = at.ingredient === undefined ? ingredientsOf(recipe, at.step) : [at.ingredient]
	const ing = at.ingredient === undefined ? undefined : recipe.ingredients[at.ingredient]
	const title = ing ? ingredientName(ing) : placeName(placeOf(recipe.steps, at.step))
	// Close up, the ingredient is its own heading.
	const plain = ing !== undefined && !ask.talking
	return { title, plain, foods: plain ? [] : [...new Set(foods)].slice(0, 3) }
}

/** On one line. A long part's name gives way; the step in it is what tells one question from the next. */
function Title({ children }: { children: string }) {
	const [, name = children, step] = /^(.+,)( step \d+)$/.exec(children) ?? []
	return (
		<span className="flex min-w-0">
			<span className="truncate">{name}</span>
			{step ? <span className="shrink-0 whitespace-pre">{step}</span> : null}
		</span>
	)
}

const Foods = ({ recipe, foods }: { recipe: CookRecipe; foods: readonly number[] }) =>
	// With large letters their room is the title's.
	foods.map((i) => (
		<span key={i} className="shrink-0 @max-[14rem]:hidden">
			<IngredientThumb
				bare
				size={34}
				category={recipe.ingredients[i]?.category}
				imageUrl={recipe.ingredients[i]?.imageUrl}
			/>
		</span>
	))

function Body(props: CookAskProps & { at: AskAt; list?: ReactNode }) {
	const place = usePlace(props, props.at, props.list)
	if (!props.ask.can) return <div className="overflow-y-auto px-xl pb-xl">{place.intro}</div>
	return <AskContent frame="panel" onClose={props.ask.close} place={place} />
}

/** Over the step: a sheet that leaves the instruction in sight. */
export function AskSheet(props: CookAskProps) {
	const { ask, recipe } = props
	const [last, setLast] = useState<AskAt | null>(ask.at)
	if (ask.at && ask.at !== last) setLast(ask.at)
	return (
		<Drawer open={ask.at !== null} onOpenChange={(open) => !open && ask.close()}>
			{last ? <SheetInside {...props} at={last} recipe={recipe} /> : null}
		</Drawer>
	)
}

/** Low on the screen on a desktop, too: the instruction above it is what the question is about. */
const SHEET = "[--sheet-inset:0px] desktop:top-auto desktop:bottom-[10dvh] desktop:pb-md"

function SheetInside(props: CookAskProps & { at: AskAt }) {
	const { at, ask, recipe } = props
	const { title, plain, foods } = useAbout(props, at)
	const tall = ask.talking || at.ingredient !== undefined
	return (
		<DrawerContent
			data-ask=""
			className={cn(SHEET, tall ? "h-[78dvh] desktop:h-[60dvh]" : "min-h-[17rem]")}
		>
			<DrawerHeader className="@container pr-lg pl-xl">
				<DrawerTitle
					aria-label={title}
					className={plain ? "sr-only" : "flex min-h-(--touch-target) items-center gap-sm"}
				>
					<Foods recipe={recipe} foods={foods} />
					<Title>{title}</Title>
				</DrawerTitle>
			</DrawerHeader>
			<Body {...props} />
		</DrawerContent>
	)
}

/** Beside the steps, in the ingredients' place; `list` is what stood there, still in sight until asked. */
export function AskPanel(props: CookAskProps & { at: AskAt; list: ReactNode }) {
	const { title, plain, foods } = useAbout(props, props.at)
	const section = useRef<HTMLElement>(null)
	// What opened it is in the steps, or gone with the list. The field takes the focus itself once it is
	// there (the chat may still be loading); until then, and close up, it is the panel's, or the next
	// letter typed would move the steps.
	// biome-ignore lint/correctness/useExhaustiveDependencies: each time it is opened
	useEffect(() => {
		const el = section.current
		if (!el?.contains(document.activeElement)) el?.focus({ preventScroll: true })
	}, [props.ask.opened])
	return (
		<section
			ref={section}
			tabIndex={-1}
			aria-label={title}
			data-ask=""
			className="flex min-h-0 flex-1 flex-col pb-md outline-none"
		>
			<div className="@container flex min-h-(--header-height) shrink-0 items-center gap-sm pr-md pl-lg">
				<Foods recipe={props.recipe} foods={foods} />
				<h2
					aria-label={title}
					className={plain ? "sr-only" : "min-w-0 text-subtitle-strong text-label-primary"}
				>
					<Title>{title}</Title>
				</h2>
				<IconButton
					icon="close"
					aria-label="Close"
					size="desktop"
					className="ml-auto"
					onClick={props.ask.close}
				/>
			</div>
			<Body {...props} />
		</section>
	)
}
