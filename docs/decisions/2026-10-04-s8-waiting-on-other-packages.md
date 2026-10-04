# What Chat took from S9 and S10

- Date: 2026-10-04 (S8, Chat and Ask)
- Context: The composer's trailing slot is Stop > Send > Mute > voice, and the gates differ for
  the instance owner. Mute needs S9's live call state, the owner check needs S10's
  `useInstanceStatus`, and the model key lives in S10's Settings.
- Decision: The composer shows Stop, then Send, then Talk to Buna (`talk_to_buna`, when it is
  registered and available and no call is up), then a disabled Send. During a call Mute is on S9's
  pill, right above the composer (docs/decisions/2026-10-04-s8-voice-in-chat.md). The gate asks
  `useInstanceStatus().isInstanceOwner` and shows member copy until it answers. The owner's
  "Set up Ask Buna" opens `/settings/keys` (AI and keys, where the OpenRouter key goes); "Open
  Settings" for an allowance or a plan opens `/settings`.
- Consequence: If Settings grows a billing or plan section, point the quota and plan gates at it.
