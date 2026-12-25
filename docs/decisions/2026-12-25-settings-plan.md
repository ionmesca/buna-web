# Settings › Plan: the hosted plan page

2026-12-25.

**Context.** Buna Cloud sells Cloud Plus and credit packs through Polar. The iPhone app shows the plan
(BillingScreen) but buys nothing: "Changes happen on the web". The web app had no plan page since the
old web app was removed, so a person had nowhere to pay, and the backend's checkout return link
(`/settings/plan?checkout=...`) led nowhere.

**Decision.**

- A Plan section in Settings, shown only when `billing:getStatus` names a hosted plan with billing on
  (billing blindness: a self-hosted Buna never sees a plan, a price or a meter; a link to it opens
  General). It follows the July upgrade-surfaces decision and BillingScreen: the plan with its price
  and renewal, this month's meters (honey from 80%, never red) with any pack credits in a row of their
  own, and one control for the plan owner. BillingScreen's "What's left" is not repeated here: it is the
  meters said again.
- **One cake stand for the plan** (`PlanCake`): a small meringue nest on Cloud Free, the whole pavlova
  on Cloud Plus, standing out over the card's edge. When Cloud Plus lands while the person is there,
  the pavlova is put together in place in under two seconds, from layers cut out of the same photo
  (`public/art/plan-cake`), which only that moment loads. Reduced motion fades one into the other.
- Get Cloud Plus first states the final, tax-inclusive price, the household line and the renewal
  date, then leaves for the provider. Back from checkout, a short note says it worked.
- Checkout starts through the backend's HTTP route, not a Convex function: the route sees the
  buyer's address, which sets the currency and tax Polar charges. That is a new seam,
  `BackendRuntime.billing` (`src/backend/billing-links.ts`, faked in `src/backend/fake/billing.ts`).
  The page only goes to a `polar.sh` address or back to itself.
- **Limits land on Plan.** A month's messages, voice minutes or imports used up sends the person to
  `/settings/plan?limit=messages|voice|imports`: Ask's gate (Open Settings), the import sheet's note
  (the backend's sentence, then Open Settings) and voice (the pill or capsule says "You're out of
  voice minutes." and opens Settings). The page then opens with what ran out, when it comes back,
  and for the plan owner what helps: Cloud Plus on Free, and a pack only where a pack holds what ran
  out (none for imports). Packs are sold only there. Members read the same words with no buttons.
- **Departs from July's upgrade surfaces:** July put the wall at the blocked action (a sheet over
  Ask, voice or import). The web shows it on one page instead, so the checkout, the pack offer and
  the return all live in one domain and a lazy domain never loads billing. The cost is one more tap.
- **Departs from native:** the price says € in a European time zone and $ elsewhere. Polar decides the
  real currency from the buyer's country; the page's guess can be wrong for someone travelling, and
  the checkout shows the final number either way.

- **Back from checkout, the page waits for the truth.** `?checkout=success` only says where the person
  came from. Until the household is on Plus the note says it is being set up; when the backend hears
  from the provider, the words on the plan's card, its row,
  its picture and the meters change together, live.

**Consequence.** `?demo=free` and `?demo=plus` show the page on the demo household, and checkout comes
straight back to it, with Cloud Plus landing three seconds later. The billing icon gained its Fill glyph (selected nav row); the iPhone manifest
needs the same change so a refresh keeps it.
