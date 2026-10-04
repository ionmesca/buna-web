# What Chat shows until S9 and S10 land

- Date: 2026-10-04 (S8, Chat and Ask)
- Context: The composer's trailing slot is Stop > Send > Mute > voice, and the gates differ for
  the instance owner. Mute needs S9's live call state, the owner check needs S10's
  `useInstanceStatus`, and the key lives in S10's Settings section.
- Decision: The composer shows Stop, then Send, then "Talk to Buna" (`talk_to_buna`, when S9
  registers it and it is available), then a disabled Send. Mute is not drawn. The gate asks
  `useInstanceStatus().isInstanceOwner` and shows member copy until it answers, and the owner's
  button opens `/settings`.
- Consequence: Once S9 publishes call state, Mute joins the slot between Send and voice. Once S10
  lands, the owner sees "Set up Ask Buna"; point it at S10's Ask section when that has a URL.
