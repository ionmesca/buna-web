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
  Tokens are read with `bearerAuth:listMyTokens` (live tokens only), as native does, rather than
  `listMyConnectionTokens`. The household id a write needs comes from
  `householdMembers:getMyDefaultHousehold` inside the handler, so inputs stay ids of the thing
  being changed.
- Consequence: Settings' Sign out row runs S1's `sign_out` by name, and Delete account runs it
  after `delete_account` succeeds.
