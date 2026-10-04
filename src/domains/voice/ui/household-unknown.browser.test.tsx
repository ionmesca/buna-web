// A Talk pressed while the page knows the person but not yet their household, in its own file so
// the page has not learned a household before. Until that first answer, a switch cannot be told
// apart from the household arriving, so such a press is answered as voice still loading and never
// starts in the household that answers (whole-release review P2, its second pass). Once the
// household is known, Talk starts. On the fake backend and the fake voice pair.
import "@/design-system/styles/app.css"
import { expect, test } from "vitest"
import { render } from "vitest-browser-react"
import { createRegistry, createRunner } from "@/actions"
import { useSession } from "@/backend"
import { createScreenContext } from "@/context"
import { useHousehold } from "@/domains/household"
import { createVoiceApp, enableVoice } from "../../../../fixtures/household/voice"
import { talkToBuna } from "../actions"
import { voiceSurface } from "../actions/status"
import { voiceController } from "../room"
import { VoiceHost } from "./VoiceHost"

function WhoAndWhere() {
	const session = useSession()
	const household = useHousehold()
	const who = session.status === "signedIn" ? session.user.name : "Nobody"
	const where = household.status === "ready" ? household.data?.name : "a household not known yet"
	return <p>{`${who} in ${where}`}</p>
}

test("a Talk pressed before the household is known never starts in the one that answers", async () => {
	enableVoice({ consented: true })
	const app = createVoiceApp()
	const switchHousehold = app.otherHousehold()
	const answerHousehold = app.holdHousehold()
	// The Talk handler's code arrives only when let in: a first use on a slow connection.
	const gates: Array<() => void> = []
	const slowTalk = {
		...talkToBuna,
		load: () => {
			const code = talkToBuna.load()
			return new Promise<void>((resolve) => gates.push(resolve)).then(() => code)
		},
	}
	const runner = createRunner({
		registry: createRegistry([slowTalk]),
		client: app.runtime.client,
		screen: createScreenContext(),
	})
	const screen = await render(
		<app.Providers>
			<WhoAndWhere />
			<VoiceHost chatOnScreen={false} plusOpen={false} adapters={app.voice} />
		</app.Providers>,
	)
	// The host is up and knows Ana; her household has not answered.
	await expect.element(screen.getByText("Ana in a household not known yet")).toBeVisible()
	await expect.poll(() => voiceController()).not.toBeNull()
	const pressed = runner.run("talk_to_buna", {}, { source: "pointer" })
	await expect.poll(() => gates.length).toBe(1)
	// She switches, and the first household to answer is the new one.
	await switchHousehold()
	await answerHousehold()
	await expect.element(screen.getByText("Ana in The Allotment")).toBeVisible()
	gates[0]?.()
	expect(await pressed).toMatchObject({ ok: false, code: "voice_unready", outcome: "not_sent" })
	await new Promise((resolve) => setTimeout(resolve, 100))
	expect(app.voice.transports, "the mic never opens").toEqual([])
	expect(app.voice.starts, "no call starts in the household that answered").toEqual([])
	expect(voiceSurface.get().status.state).toBe("idle")
	// Now that her household is known, Talk starts there.
	const again = runner.run("talk_to_buna", {}, { source: "pointer" })
	await expect.poll(() => gates.length).toBe(2)
	gates[1]?.()
	expect(await again).toMatchObject({ ok: true })
	await expect.poll(() => app.voice.starts.length).toBe(1)
	voiceController()?.stop()
})
