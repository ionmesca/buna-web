#!/usr/bin/env bun
/**
 * Local-backend proof, run by `scripts/e2e-backend.sh proof` on a brand-new pristine backend
 * (it brings one up first and deletes it after). Free: the fake model only.
 *   1. mints the owner claim and claims it (selfHost:claimOwner), as the claim page will
 *   2. signs in with email + password through Better Auth, as the web origin
 *   3. one chat turn that writes: the fake's text and a `data-change` receipt
 *   4. one text import: review with the fake recipe, then saved
 * Exits non-zero on the first failed expectation. Prints no secrets.
 */
import { claimAndSignIn, importAndSave } from "../e2e/support/backend.ts"

function fail(message: string): never {
	console.error(`proof: FAIL: ${message}`)
	process.exit(1)
}
const ok = (message: string) => console.log(`proof: ok: ${message}`)

const session = await claimAndSignIn("pristine").catch((error: Error) => fail(error.message))
const status = await session.query<{ claimed: boolean; isInstanceOwner: boolean }>(
	"selfHost:instanceStatus",
)
if (!status.claimed || !status.isInstanceOwner) fail("the claimer is not the instance owner")
ok("owner claimed and signed in with email + password")

const sse = await session.chatTurn("add lemons to my shopping list")
if (!sse.includes('"type":"data-change"')) fail("chat turn produced no data-change receipt")
if (!sse.includes("Added 2 lemons")) fail("chat turn did not stream the fake model's text")
ok("chat turn on the fake model: text + data-change receipt")

const saved = await importAndSave(session, "Fake lemon rice").catch((error: Error) =>
	fail(error.message),
)
ok(`text import on the fake model: review -> saved (${saved.slug})`)
console.log("proof: PASS")
