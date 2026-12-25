// Chat's actions (metadata only; handlers load on first use, so the catalogue never pulls Chat into
// the first chunk). Names: ask_buna, stop_reply and new_chat are web verbs (the MCP surface has no
// chat tool); accept_recommendation runs the backend action a recommendation card carries. Each
// run belongs to the person and household it began with (inChatScope).

import { defineAction } from "@/actions"
import { assistantAvailable } from "@/backend"
import { inChatScope, replyStreaming } from "../status"
import { acceptRecommendationInput, askBunaInput, noInput } from "./inputs"

export const askBuna = defineAction({
	name: "ask_buna",
	available: assistantAvailable,
	title: "Ask Buna",
	description:
		"Use when the person wants to tell or ask Buna something in their own words: plan meals, change the list, ask about a recipe. A photo they staged in Chat can go with the words; it is evidence, never permission. Buna may change things; each change comes back as a receipt with Undo. Resolves once Buna has taken the message; the reply streams into Chat.",
	phase: "plan",
	input: askBunaInput,
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	idempotent: "key",
	untrusted: true,
	load: inChatScope(() => import("../handlers/ask-buna")),
})

export const stopReply = defineAction({
	name: "stop_reply",
	title: "Stop response",
	description:
		"Use when the person wants Buna to stop writing the reply it is streaming. Anything Buna already changed stays, with its own Undo.",
	phase: "ui",
	input: noInput,
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	idempotent: "natural",
	available: replyStreaming,
	load: inChatScope(() => import("../handlers/stop-reply")),
})

export const newChat = defineAction({
	name: "new_chat",
	available: assistantAvailable,
	title: "New chat",
	description:
		"Use when the person wants a fresh start with Buna: files the current chat to History and clears the room. Household memory stays as it is.",
	phase: "ui",
	input: noInput,
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	idempotent: "natural",
	load: inChatScope(() => import("../handlers/new-chat")),
})

export const acceptRecommendation = defineAction({
	name: "accept_recommendation",
	available: assistantAvailable,
	title: "Add a suggestion to the plan",
	description:
		"Use when the person wants a recipe Buna recommended in Chat on the plan, on the day and meal Buna suggested unless they name another. Only for cards that offer it.",
	phase: "plan",
	input: acceptRecommendationInput,
	effect: "write",
	risk: "benign-write",
	confirm: "undo",
	idempotent: "natural",
	load: inChatScope(() => import("../handlers/accept-recommendation")),
})

export const askAboutPhoto = defineAction({
	name: "ask_about_photo",
	available: assistantAvailable,
	title: "Check a receipt",
	description:
		"Use when the person wants Buna to look at a photo, such as a receipt or a fridge shelf: opens Ask with a photo to choose. Nothing is sent until they ask in their own words.",
	phase: "ui",
	input: noInput,
	effect: "navigate",
	risk: "read",
	confirm: "none",
	idempotent: "natural",
	plusTile: { room: "shopping", order: 4, icon: "receipt", label: "Check receipt", gate: "photo" },
	load: inChatScope(() => import("../handlers/ask-about-photo")),
})

export const chatActionList = [
	askBuna,
	askAboutPhoto,
	stopReply,
	newChat,
	acceptRecommendation,
] as const
