# Chat is one person's, in one household

- Date: 2026-10-04 (S8, after the whole-app review's P1)
- Context: The live chat store was cached by transport, which outlives a sign-out and a household
  switch, and the draft sat under one unscoped storage key. After Ana signed out and Chris signed
  in on the same page, Ana's prompt and streaming reply showed in Chris's Chat, and her unsent
  draft filled his composer. The durable thread is already scoped by the backend; the leak was the
  page's own state.
- Decision:
  - Chat's page state belongs to a scope: the signed-in person in their current (default)
    household. That covers the live turns and their streams, the Undo state, the draft, the New
    chat cut, an opened receipt strip and the runs a strip undid.
  - `ChatScope` (a shell slot, rendered once inside the session gate; `ChatScopeKeeper` in
    `status.ts`, re-exported by the index) reads the session and
    `useHousehold()` and moves Chat to the new scope when either changes. A sign-out unmounts the
    gate's children before they see it, so the keeper also leaves a listener on the auth port for
    the page: the moment the signed-in person changes or signs out, Chat drops everything.
  - Chat follows the person before it knows their household (`holder` in `status.ts`): what it
    holds while no household is known is that person's. A sign-out or another person drops it
    whether or not a household was ever confirmed (release review 2: on a restored session whose
    household lookup was pending or failing, the next person inherited the draft and live turns).
  - On a scope change the bound store lets go of every stream (its send answers `cancelled`,
    quietly) and starts empty, the draft becomes the new scope's, and receipts are forgotten. The
    one exception is the same person learning where they are: words typed and turns started
    before that stay, and are kept for them (the change is `carried` to every follower).
  - An answer that lands after Chat moved on touches nothing: a refused send does not put its
    words back, a call's words and words an Ask link seeds (`open_ask { draft }`) do not reach
    the next draft, a late Undo marks nothing and New chat
    does not cut the next room (`captureChatScope`). A run Chat starts (`runForChat`: a send, a
    Use, an Undo) is cancelled if Chat moves on before it leaves, so a first send whose code is
    still loading never reaches the model for the next household. Chat's actions also hold
    their own runs to the scope they began in (`inChatScope` on each action's code), so New chat
    or a send asked from the palette or by an agent, whose code arrives after a switch, sends
    nothing. The runner itself starts no handler for a run let go while its code loaded.
  - Voice ends a call quietly when the person or household changes (S9,
    `src/domains/voice/ui/use-voice-scope.ts`), and the words it hands back as it ends must not
    reach the next draft, so the keeper notes the scope a call began in, and those words reach
    the draft only if Chat is still there. A
    call is up only while it connects, talks or ends: a failed or unavailable call has already
    handed its words back, so a retry in the next household begins there.
  - "No household" counts only once the backend names the person (`users:getCurrentUser`), the
    session gate's own rule. The backend answers none for a moment after sign-in, before it knows
    who asks; treating that as "no one" erased the saved draft on a first load, so Chat stays
    where it was. A confirmed none (the last household left or removed while Settings stays
    open) drops Chat like a sign-out.
  - Storage keys carry the scope (`buna.chat.draft:<user>:<household>`,
    `buna.chat.cutAt:<user>:<household>`). Entering a scope deletes every other stored draft and
    the unscoped keys earlier builds wrote, so a sign-out leaves no draft on the device. Other
    scopes' cuts stay: they are timestamps, and keeping them means a person's New chat survives
    signing out and back in.
  - The keeper is in the first load, so `status.ts` holds only the scope. What follows it (the
    store, the draft, the receipt strip) loads with Chat, Plan or Shopping and registers with
    `followChatScope` when it is first used; until then there is nothing of it to drop. The
    keeper reads only whether the backend names the person, so no user schema loads up front.
- Consequence: Anything new Chat keeps on the page or the device must follow the scope
  (`followChatScope`, `scopedKey`), anything that writes Chat state after an await checks it
  first (`captureChatScope`), Chat's own runs go through `runForChat`, and a new Chat action's
  code loads through `inChatScope`. Ending a live call on a change is voice's (S9); Chat and
  voice each read the change through the session gate's rule, and one shared scope helper for
  both is a later lift. A household switch in another tab drops this tab's Chat too.
  For the web rebuild: the same rule applies wherever Chat state outlives a route.
