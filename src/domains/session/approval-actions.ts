// The approval pages' actions (metadata; handlers load on first use). Never offered to a browser agent
// or the palette: each is the person's own answer, on the page that says who asks and for what.
import { defineAction } from "@/actions"
import { allowAppInput, approveDeviceInput, denyAppInput, denyDeviceInput } from "./inputs"

const ANSWER = {
	phase: "ui",
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	idempotent: "none",
	agent: false,
	palette: false,
} as const

export const allowApp = defineAction({
	name: "allow_app",
	title: "Allow an app",
	description: "Use when the person allows the app on the approval page to use their Buna.",
	...ANSWER,
	input: allowAppInput,
	load: () => import("./handlers/answer-app").then(({ allow }) => ({ default: allow })),
})

export const denyApp = defineAction({
	name: "deny_app",
	title: "Turn an app away",
	description: "Use when the person says no to the app on the approval page.",
	...ANSWER,
	input: denyAppInput,
	load: () => import("./handlers/answer-app").then(({ deny }) => ({ default: deny })),
})

export const approveDevice = defineAction({
	name: "approve_device",
	title: "Approve a device",
	description: "Use when the person approves the tool that shows a code in their terminal.",
	...ANSWER,
	input: approveDeviceInput,
	load: () => import("./handlers/answer-device").then(({ approve }) => ({ default: approve })),
})

export const denyDevice = defineAction({
	name: "deny_device",
	title: "Turn a device away",
	description: "Use when the person says no to the tool that shows a code in their terminal.",
	...ANSWER,
	input: denyDeviceInput,
	load: () => import("./handlers/answer-device").then(({ deny }) => ({ default: deny })),
})
