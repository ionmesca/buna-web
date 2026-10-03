// Class merging that knows Buna's token names (the one `cn` for the whole app). The stock merge
// rules read `text-row-title` as a colour, so `text-row-title text-label-primary` lost the type role,
// and never merged `p-xl` with `p-lg` or `rounded-capsule` with `rounded-chip`. The names come from
// the generated tokens, so a new token merges correctly without touching this file.
import { createCn } from "cn/config"
import { themeNames } from "./tokens/tokens.gen"

export const cn = createCn({
	extend: {
		theme: {
			text: [...themeNames.text],
			spacing: [...themeNames.spacing],
			radius: [...themeNames.radius],
			shadow: [...themeNames.shadow],
			ease: [...themeNames.ease],
			leading: [...themeNames.leading],
			animate: [...themeNames.animate],
		},
	},
})

/** Base UI parts also accept a state function as `className`; Buna wrappers take a plain string so
 *  the token classes always merge. */
export type WithClassName<P> = Omit<P, "className"> & { className?: string }
