// Buna button: UI SDK Button with the native registers (DESIGN.md › The registers, The action
// inks). One `affirmative` per component; everything reversible is `ordinary`.
import { Button as ButtonPrimitive } from "@ui-sdk/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import type { ComponentProps } from "react"
import { cn, type WithClassName } from "../cn"

const buttonVariants = cva(
	[
		"group/button relative isolate inline-flex shrink-0 select-none items-center justify-center gap-xs",
		"whitespace-nowrap rounded-capsule outline-offset-2 [&_svg]:pointer-events-none",
		// Hover and press washes live on a layer in the button's own shape.
		"after:pointer-events-none after:absolute after:inset-0 after:-z-10 after:rounded-[inherit]",
		"after:transition-[background-color] after:duration-(--dur-hover) after:ease-out",
		"transition-[scale,opacity,background-color,color] duration-(--dur-press) ease-out",
		"disabled:cursor-not-allowed disabled:opacity-40 data-disabled:cursor-not-allowed data-disabled:opacity-40",
	],
	{
		variants: {
			variant: {
				/** Provider branding is prescribed by Apple and Google. */
				apple: "bg-sign-in-apple-surface text-sign-in-apple-ink hover:after:bg-fill-hover",
				google: "bg-surface text-label-primary shadow-hairline hover:after:bg-fill-hover",
				/** The one act that commits or completes (Send, Add to plan, Start cooking). */
				affirmative: "bg-action-affirmative text-ink-on-solid hover:bg-action-affirmative-hover",
				/** Reversible everyday actions (Undo, Retry, Save an edit). The default. */
				ordinary: "bg-muted text-label-primary hover:after:bg-fill-hover",
				/** De-emphasised or secondary. No fill. */
				quiet: "text-label-secondary hover:after:bg-fill-hover",
				/** Destructive ink, no fill: the confirm step behind it owns the emphasis. */
				destructive: "text-error-ink hover:after:bg-fill-hover",
				/** Floating chrome: card capsule, hairline, detached shadow; press is a wash, not a fade. */
				chrome:
					"bg-card text-label-primary shadow-[var(--shadow-hairline),var(--shadow-detached)] hover:after:bg-fill-hover active:after:bg-chrome-press-wash active:after:duration-0",
				/** A full-width row in a card block (drawer and confirm rows): label leads, glyph trails.
				 *  Press dims the row (`press-row`, styles/recipes.css), never a scale or a wash. */
				row: "w-full justify-between rounded-none first:rounded-t-card last:rounded-b-card px-lg py-row-gap text-left text-label-primary outline-offset-[-2px] hover:after:bg-fill-hover active:not-disabled:opacity-(--row-press-opacity)",
			},
			size: {
				/** The one main button of a sheet or form. Phone: full width, 52 px, card corners.
				 *  Desktop: its natural size on the right. Inline and floating buttons stay capsules. */
				block:
					"min-h-13 w-full rounded-card px-xl text-body font-semibold desktop:min-h-10 desktop:w-auto desktop:self-end",
				/** Phone: a 44 px touch target. */
				md: "min-h-(--touch-target) px-lg text-row-title",
				/** Desktop compact: 32 px. */
				sm: "min-h-8 px-md text-subtitle-strong",
				/** Icon only, 44 px. Always pass `aria-label`. */
				icon: "size-(--touch-target) text-row-title",
				/** Icon only, 30 px (desktop chrome). Always pass `aria-label`. */
				"icon-sm": "size-(--icon-button) text-subtitle",
			},
		},
		compoundVariants: [
			{
				variant: ["affirmative", "ordinary", "quiet", "destructive"],
				className:
					"active:not-disabled:scale-(--press-scale) active:not-disabled:opacity-(--press-opacity)",
			},
			{ variant: "chrome", className: "active:not-disabled:scale-(--press-scale-chrome)" },
		],
		defaultVariants: { variant: "ordinary", size: "md" },
	},
)

type ButtonProps = Omit<WithClassName<ComponentProps<typeof ButtonPrimitive>>, "onClick"> &
	Pick<ComponentProps<"button">, "onClick"> &
	VariantProps<typeof buttonVariants>

function Button({ className, variant, size, ...props }: ButtonProps) {
	return (
		<ButtonPrimitive
			data-tip={size?.startsWith("icon") ? "" : undefined}
			className={cn(buttonVariants({ variant, size }), className)}
			// UI SDK hands `onClick` any element, since `render` may draw a link; ours say what they draw.
			{...(props as ComponentProps<typeof ButtonPrimitive>)}
		/>
	)
}

export type { ButtonProps }
export { Button, buttonVariants }
