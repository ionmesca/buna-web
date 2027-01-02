// The sidebar's own action (ADR 0005), beside the shell's others (actions.ts): folding it to its icons
// and back. Kept on this device (preferences.ts).
import { z } from "zod/mini"
import { type Done, defineAction } from "@/actions"
import { currentFrame } from "./frame"
import { shellPreferences } from "./preferences"
import { placeOf } from "./rooms"
import { currentHref } from "./router-port"

export const foldSidebar = defineAction({
	name: "fold_sidebar",
	title: "Fold or open the sidebar",
	description:
		"Use when the person wants more room for the page on a computer: folds the sidebar to its icons, or opens it again. Changes this device only.",
	phase: "ui",
	input: z.strictObject({}),
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	idempotent: "none",
	agent: false,
	// While cooking it is folded whatever was chosen.
	available: () =>
		currentFrame() === "desktop" && placeOf(new URL(currentHref()).pathname).layer !== "cook",
	shortcut: { scope: "global", key: "[" },
	load: async () => ({
		default: {
			async run(): Promise<Done> {
				const folded = !shellPreferences.get().folded
				shellPreferences.set({ folded })
				return { ok: true, summary: folded ? "Sidebar folded" : "Sidebar open" }
			},
		},
	}),
})
