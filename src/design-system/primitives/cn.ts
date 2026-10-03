// Class merging that knows Buna's token names. The stock merge rules read `text-row-title` as a
// colour (so `text-row-title text-label-primary` lost the type role) and never merged `p-xl` with
// `p-lg` or `rounded-capsule` with `rounded-chip`. Every primitive merges through this one.
import { createCn } from "cn/config"
import { radius, spacing, typeRoles } from "../tokens/tokens.gen"

const kebab = (name: string) => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)

const TYPE_ROLES = [...Object.keys(typeRoles).map(kebab), "display", "micro"]
const SPACING = Object.keys(spacing).map(kebab)
const RADII = [...Object.keys(radius), "capsule", "full"]
const SHADOWS = ["bar", "detached", "pop", "card-lift", "top-light", "hairline", "image-outline"]

export const cn = createCn({
	extend: {
		theme: { text: TYPE_ROLES, spacing: SPACING, radius: RADII, shadow: SHADOWS },
	},
})

/** Base UI parts also accept a state function as `className`; Buna wrappers take a plain string so
 *  the token classes always merge. */
export type WithClassName<P> = Omit<P, "className"> & { className?: string }
