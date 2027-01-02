// What the shell's navigation actions have in common (actions.ts, ask-actions.ts).
import { z } from "zod/mini"
import type { ActionContext } from "@/actions"

/** Keyboard, palette, voice, tests and agents open surfaces at once; a pointer gets the motion. */
export const instant = (ctx: ActionContext) => ctx.source !== "pointer" && ctx.source !== "plus"

export const ROOM = { scope: "global" } as const
export const navigation = {
	phase: "ui",
	input: z.strictObject({}),
	effect: "navigate",
	risk: "read",
	confirm: "none",
	idempotent: "natural",
} as const
