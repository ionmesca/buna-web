// Plan ahead on an install without Buna's assistant (a self-hosted Buna): the planning goes to the
// person's own agent, so the door copies a prompt for it, naming the install's tools as
// self-host/AGENTS-RECIPES.md does.
import type { Done } from "@/actions"
import { showToast } from "@/design-system/components/Toast"

export const PLAN_AHEAD_PROMPT =
	"Plan my meals in Buna for the next few days. Use the tools in self-host/AGENTS-RECIPES.md: " +
	"read what is planned with tools:upcomingPlan, choose recipes from my library with " +
	"tools:findRecipes or tools:listRecipes, and put each one on a day with tools:planMeal. " +
	"Then tell me what you planned."

/** A self-hosted Buna may be served over plain http on a home network, where the clipboard API is
 *  missing: the older copy command still works there. */
function copyByHand(text: string): boolean {
	const field = document.createElement("textarea")
	field.value = text
	field.setAttribute("readonly", "")
	field.style.position = "fixed"
	field.style.opacity = "0"
	document.body.append(field)
	field.select()
	try {
		return document.execCommand("copy")
	} catch {
		return false
	} finally {
		field.remove()
	}
}

async function copy(text: string): Promise<boolean> {
	try {
		await navigator.clipboard.writeText(text)
		return true
	} catch {
		return copyByHand(text)
	}
}

export async function copyPlanAheadPrompt(): Promise<Done> {
	if (!(await copy(PLAN_AHEAD_PROMPT))) {
		showToast({ message: "Couldn't copy the prompt" })
		return { ok: false, code: "clipboard", message: "Couldn't copy the prompt" }
	}
	showToast({ message: "Copied a prompt for your own agent" })
	return { ok: true, summary: "Copied a prompt for your own agent" }
}
