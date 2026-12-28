# Settings action names, agent exposure and reads

- Date: 2026-10-04 (S10)
- Context: None of Settings' writes has a backend MCP tool of the same job except
  `update_household`. S1 owns `accept_invite` (the signed-out `/join` path). Plan 1.8 keeps
  claim, sign-in and out, tokens, keys and account deletion from browser agents.
- Decision: Web verbs: `invite_member`, `revoke_invite`, `accept_invite_offer` (accepting an offer
  waiting in Settings, distinct from S1's `accept_invite`), `transfer_ownership`, `remove_member`,
  `leave_household`, `create_token`, `revoke_token`, `export_data`, `delete_account`, plus the
  household's `set_measurement_system`. `agent: false` on everything that grants or removes
  access or touches the account (invites, joins, member management, leave, tokens, export,
  deletion); `update_household`, `set_measurement_system` and `revoke_invite` stay agent-usable.
  Tokens were read with `bearerAuth:listMyTokens`; since 2026-12-28 with `listMyConnectionTokens`,
  which also says whose site an app is, and the live ones are kept here. The household id a write needs comes from
  `householdMembers:getMyDefaultHousehold` inside the handler, so inputs stay ids of the thing
  being changed.
- Consequence: Settings' Sign out row runs S1's `sign_out` by name, and Delete account runs it
  after `delete_account` succeeds.

## Actions finish their own job, whatever surface runs them (review)

- Date: 2026-10-04 (S10, after the Astra review)
- Context: The palette and voice run any available action that needs no input. `export_data`
  downloaded only from the Account button's callback, `invite_member` copied its link only from
  the Invites button, and `leave_household` relied on the screen hiding Leave from a sole owner.
- Decision: `export_data` downloads in its handler. `invite_member` is `available` only while
  Settings › Household is on screen (its section is published in screen context), where the new
  link is listed with Copy; a write may not navigate, so it cannot take the person there.
  `leave_household` checks the native rule in its handler (refuses a sole owner or sole member).
  `update_household` with time limits and servings together names the time limits that saved when
  the second write is refused. `set_default_household` (Account › Households, native
  "Make default") is new, `agent: false`.
- Consequence: Running `invite_member` anywhere else answers "That isn't available here.". Code that
  runs it outside the screen (contract tests) publishes `{ section: "household" }` under the
  `settings` key first.

## Needs from shared files (for the Lead)

- `ScreenFrame`'s `back` takes no action input, so the phone Delete account page's ‹ goes to the
  Settings list (`go_settings`) rather than back to Account. Asking: `back.input?`, passed to
  `NavLink`, then the route uses `open_settings_section {section: "account"}`.
- Backend follow-ups (not S10's): `selfHost:setupStatus` reports `agentKeySet` as OpenRouter OR
  OpenAI and `emailKeySet` from `RESEND_API_KEY` alone. Reporting OpenRouter, `RESEND_FROM` and
  `RESEND_LIVE` separately would let the cards say exactly what is missing.

## A destructive household question carries its household (re-check)

- Date: 2026-10-04 (S10, after the Astra re-check)
- Context: `leave_household`, `remove_member` and `transfer_ownership` resolved "the current
  household" in the handler, after the confirm. With Make default, another tab could switch the
  default while "Leave Ana's Kitchen?" was open, and the yes would leave the other household.
- Decision: The three take `householdId` in their input, from the Settings household page that
  raised them, and the handler acts on exactly that id. The Leave confirm names the household only
  when the screen shows that same id ("this household" otherwise). Audit of the rest:
  `revoke_invite` and `revoke_token` are bound to their token; `delete_account` is account-wide;
  `invite_member` and `export_data` are not destructive and run on the click itself, with nothing
  open in between, so they act on the current household at run time (the one their screen shows).
  `create_token` does take `householdId` (whole-app review): its form stays open while the person
  types, so the household is fixed when the form opens, named in it ("For Ana's Kitchen"), and
  submitted with it. A switch in another tab meanwhile no longer hands the token to the other
  household.
- Consequence: `leave_household` now needs input, so the palette no longer lists it (it lists only
  actions that need none). Make default keeps keyboard focus (the new Default label takes it) and
  says the switch in a status region. That focus is used once and dropped as soon as focus moves
  anywhere else, so a later switch from another tab never pulls focus back to the list. A refused
  switch puts the button back (the label showed at once), and focus with it only if the switch
  still holds focus: focus moving to anything else since the press gives it up for good, even if
  focus then falls back to the page.
