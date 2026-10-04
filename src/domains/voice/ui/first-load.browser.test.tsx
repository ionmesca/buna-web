// A Talk pressed before voice knows whose page this is (its host still loading), in its own file so
// the page has not learned the scope yet. A household switch before the host mounts cannot be seen,
// so such a press is answered as voice still loading and never starts in the next household
// (whole-release review P2). On the fake backend and the fake voice pair.
import "@/design-system/styles/app.css"
import { expect, test } from "vitest"
import { render } from "vitest-browser-react"
import { createRegistry, createRunner } from "@/actions"
import { createScreenContext } from "@/context"
import { useHousehold } from "@/domains/household"
import { createVoiceApp, enableVoice } from "../../../../fixtures/household/voice"
import { talkToBuna } from "../actions"
import { voiceSurface } from "../actions/status"
import { voiceController } from "../room"
import { VoiceHost } from "./VoiceHost"

function HouseholdName() {
	const household = useHousehold()
	return <p>{household.status === "ready" ? household.data?.name : "loading"}</p>
}

test("a Talk pressed while voice loads, then a switch before it is ready, never starts", async () => {
	enableVoice({ consented: true })
	const app = createVoiceApp()
	const switchHousehold = app.otherHousehold()
	// The Talk handler's code arrives only when let in: a first use on a slow connection.
	let letIn = () => {}
	const slowTalk = {
		...talkToBuna,
		load: () => {
			const code = talkToBuna.load()
			return new Promise<void>((resolve) => (letIn = resolve)).then(() => code)
		},
	}
	const runner = createRunner({
		registry: createRegistry([slowTalk]),
		client: app.runtime.client,
		screen: createScreenContext(),
	})
	// Pressed in Ana's Kitchen before the voice host has mounted.
	const pressed = runner.run("talk_to_buna", {}, { source: "pointer" })
	await switchHousehold()
	// The host mounts in The Allotment and binds before the press's code arrives.
	const screen = await render(
		<app.Providers>
			<HouseholdName />
			<VoiceHost chatOnScreen={false} plusOpen={false} adapters={app.voice} />
		</app.Providers>,
	)
	await expect.element(screen.getByText("The Allotment")).toBeVisible()
	await expect.poll(() => voiceController()).not.toBeNull()
	letIn()
	expect(await pressed).toMatchObject({ ok: false, code: "voice_unready", outcome: "not_sent" })
	await new Promise((resolve) => setTimeout(resolve, 100))
	expect(app.voice.transports, "the mic never opens").toEqual([])
	expect(app.voice.starts, "no call starts in the next household").toEqual([])
	expect(voiceSurface.get().status.state).toBe("idle")
	voiceController()?.stop()
})
