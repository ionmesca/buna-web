# Settings › Plan: the hosted plan page

2026-12-25.

**Context.** Buna Cloud sells Cloud Plus and a credit pack through Polar. The iPhone app shows the plan
(BillingScreen) but buys nothing: "Changes happen on the web". The web app had no plan page since the
old web app was removed, so a person had nowhere to pay, and the backend's checkout return link
(`/settings/plan?checkout=...`) led nowhere.

**Decision.**

- A Plan section in Settings, shown only when `billing:getStatus` names a hosted plan with billing on
  (billing blindness: a self-hosted Buna never sees a plan, a price or a meter; a link to it opens
  General). It follows the July upgrade-surfaces decision and BillingScreen: the plan with its price
  and renewal, this month's meters (honey from 80%, never red) with any pack credits in a row of their
  own, and one control for the plan owner. The library against what the plan holds has a group of its
  own under them, because it never resets (28 December). BillingScreen's "What's left" is not repeated here: it is the
  meters said again.
- **One cake stand for the plan** (`PlanCake`): a small meringue nest on Cloud Free, the whole pavlova
  on Cloud Plus, standing out over the card's edge. The pictures are cut-outs from one camera on the
  card's own ground, beside the plan's name (27 December; a photo across the card's top before that).
  When Cloud Plus lands while the person is there, the pavlova is put together in place in under two
  seconds, from pieces cut out of the same picture (`public/art/plan-cake`), which load for
  that moment, and ahead of the step before checkout for the one person who can buy. Reduced motion fades one into the other. A used-up month shows on the
  stand: a slice gone from the pavlova once any of Plus's allowances has run out, crumbs on Free once
  all of its allowances have (27 December).
- Get Cloud Plus first states the final, tax-inclusive price, the household line, what a month holds and
  the renewal date, then leaves for the provider. The name and the price lead, on one line at title
  size; what the plan holds is three figures; the terms are small print under the one green button. The
  berries drop onto the cake as the sheet settles. A phone on its side,
  or very large text, shows no picture.
  Back from checkout, a short note says it worked.
- **What helps at a limit is a row per offer** (27 December): a picture, what you get, its price. The
  pictures say the size: the whole cake for Cloud Plus, a slice for the pack.
- **No voice on the page** (27 December). Voice is off in the hosted web app and has never been proven
  there with a real call, so the web neither promises nor sells minutes: Cloud Plus is 200 messages and
  100 imports, and the one pack is 200 messages. The backend still counts voice minutes for the
  iPhone app. Turning voice on here needs its meter, its limit and something to buy back first.
- **Cloud Free holds 100 recipes, Cloud Plus 2,000** (28 December). Only adding one is refused: a
  household over its number, or back from Cloud Plus, keeps and uses them all. The refusal leads to
  `?limit=recipes` like the month's limits, and a full library never touches the cake.
- Checkout starts through the backend's HTTP route, not a Convex function: the route sees the
  buyer's address, which sets the currency and tax Polar charges. That is a new seam,
  `BackendRuntime.billing` (`src/backend/billing-links.ts`, faked in `src/backend/fake/billing.ts`).
  The page only goes to a `polar.sh` address or back to itself.
- **Limits land on Plan.** A month's messages or imports used up sends the person to
  `/settings/plan?limit=messages|imports|recipes`: Ask's gate (Open Settings) and Add a recipe's note
  (the backend's sentence, then Open Settings). The page then opens with what ran out, when it comes back,
  and for the plan owner what helps: Cloud Plus on Free, and the pack for messages (it holds no
  imports). The pack is sold only there. Members read the same words with no buttons.
- **Departs from July's upgrade surfaces:** July put the wall at the blocked action (a sheet over
  Ask, voice or import). The web shows it on one page instead, so the checkout, the pack offer and
  the return all live in one domain and a lazy domain never loads billing. The cost is one more tap.
- **Departs from native:** the price says € in a European time zone and $ elsewhere. Polar decides the
  real currency from the buyer's country; the page's guess can be wrong for someone travelling, and
  the checkout shows the final number either way.

- **Withdraw from contract** (28 December). EU law gives a buyer 14 days to change their mind, with a
  button where they bought and a second press that confirms (Directive 2023/2673). Everyone gets it,
  without being asked where they live. What the viewer bought and may still withdraw from is a row under
  Purchases, at the end of the page, for as long as the backend lists it. "Withdraw from contract" and
  "Confirm withdrawal" are the law's own words, so they stay as they are.

- **Back from checkout, the page waits for the truth.** `?checkout=success` only says where the person
  came from. Until the household is on Plus the note says it is being set up; when the backend hears
  from the provider, the words on the plan's card, its row,
  its picture and the meters change together, live.

**Consequence.** `?demo=free` and `?demo=plus` show the page on the demo household, and checkout comes
straight back to it, with Cloud Plus landing three seconds later. The billing icon gained its Fill glyph (selected nav row); the iPhone manifest
needs the same change so a refresh keeps it.
