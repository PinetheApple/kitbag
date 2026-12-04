# Decisions log

Autonomous and user rulings on points SPEC.md leaves open or general. **SPEC.md
stays the source of truth and is user-owned** — this file never overrides it; it
records choices that fill gaps SPEC does not state, so autonomy leaves an audit
trail instead of silent drift.

Format: `YYYY-MM-DD · <topic> (SPEC §ref) — decision. Rationale. [user | recorded]`

---

- **2026-07-21 · D1 downbeat tracker (§4.3/§4.6)** — Vendor **QM-DSP `BarBeatTrack`**,
  SPEC's preferred researched choice; accept the GPL dependency. Record the vendored
  version + license from its `LICENSE` when it lands (#12). Rationale: SPEC already
  names it preferred and license-compatible; user ruled to adopt rather than extend
  the hand-rolled `beat_tracker.cpp`. Unblocks Track D (D2–D4). **[user]**

- **2026-07-21 · Resampler quality (§4.6, #22)** — **Keep miniaudio linear.** Do not
  add a Speex-grade resampler / new dependency now; revisit only if audible artifacts
  show on real stems. Closes #22. **[user]**

- **2026-07-21 · Per-beat mute cascade (§4.2/§4.7, #21)** — A muted beat **mutes its
  subdivisions too** (cascade = yes), on the **`position` / speaker-time** base — mute
  what is heard at the speaker, not grid-time. Implementation caution: do not blindly
  switch `OnSubdivisionTick` to `floor(position)`; ralph must confirm the fix does not
  regress other latency-offset runs (the reason #21 was parked). Unblocks the #21
  defect fix. **[user ruled cascade; time base = position per rec]**

- **2026-07-21 · Test-tone (§16, #17)** — Folded into **A5** (#10). **RESOLVED
  2026-07-22 (A5 landed): deleted** `kb_engine_set_test_tone` / `RenderTestTone` /
  the tone fields and `tone_test.c`. The only consumer was the dev tool itself — no
  product surface — so §16 (no orphan exports) forces delete over the accumulate-fix
  path. Closes #17. **[recorded — user delegated]**

- **2026-07-22 · Live-seek source reposition (§4.1/§4.4)** — Re-tracked as **#25**,
  not folded into A5. A live seek clears a `SpscBulkRing` the callback is still
  draining → bounded transient glitch (no crash). Pre-existing in the mixer; the
  A5 player mirrors it. A5 is a thin transport and correctly did not widen scope;
  the residual pointer (`mixer.cpp` + tracker) now points at #25 instead of dangling
  at a closed task. Fix = rebuild+republish-on-seek by atomic swap. **[recorded]**

- **2026-07-22 · Live-seek in-place quiescence gate (§4.1/§4.4/§4.5, #25)** — In-place
  `AudioSource::Seek`→ring `Clear` runs **only when the device is stopped AND the
  read-ahead thread is idle**; any seek while `engine_running` (paused included) and
  `Stop()` while the device is live route through the rebuild+republish path
  (`ReseekLive`). ralph's review found gating on `is_running()` alone left a one-block
  pause→seek window that reintroduced the `filled = 0 - old_tail` underflow. The
  conjunction is a strict superset of ralph's `!engine_running` recommendation — the
  literal form broke 17 hand-driven `Process` tests that seek with `engine_running=false`
  while the source thread runs. A failed rebuild suppresses the `kSeek` enqueue so
  transport can't advertise a position the audio isn't at. Closes #25. **[recorded — review-driven]**

- **2026-07-22 · D3 beat-grid BLOB scope (§4.3 vs §11) — RESOLVED, user ruling in #14.**
  The block was a phantom: it conflated §4.3 downbeat *detection* (native, already shipped
  in D2/#13 — `downbeat.cpp` QM-DSP detector + `kb_analyze_song` int32 emit + the
  `analyze_test_downbeat` verify that already mirrors the 4/4 degraded fallback) with §11
  *persistence* (the `+ downbeat indices` BLOB column lives in the Drizzle/op-sqlite store,
  §11.2 lines 1272/1280–1282 — TS, Phase 2). Ruling: (1) native §4.3 = complete, **#14
  closed**; (2) **no native BLOB serializer** — §16 orphan, the raw-int32 ABI is the whole
  native surface; (3) the BLOB column → §11.3/Phase 2, folded with the *real* SPEC §11 D3
  (drop `volume`/`latencyOffset`) and D4 (identity tuple); (4) #15 stays Phase-1 but narrows
  to one native test case (absent-list → every `beats_per_bar`-th beat). **D-number collision
  recorded:** tracker Track-D "D3/D4" (downbeat BLOB/verify) ≠ SPEC §11.3 "D3/D4"
  (drop-columns/identity-tuple) — different numbering, do not conflate. **[user]**

- **2026-07-23 · F-Droid Inclusion Policy Hermes/prebuilt-binary clause (§13.8.1, #38)
  — CORROBORATED against raw source (wording reproduced across fetches, not byte-exact —
  see caveat below), scope narrower than the note implied.**
  Re-fetched the *raw* source markdown (not the rendered page) directly from F-Droid's
  own docs repo: `https://gitlab.com/fdroid/fdroid-website/-/raw/master/_docs/Inclusion_Policy.md`
  (project id 2151437, file last touched by commit `30d61e8b` "Inclusion_Policy - re-add
  binary section", 2026-03-06; most recent commit to the file overall is `5f9e2980`,
  2026-04-17, an unrelated quality-control-section addition — so the binary clause is
  stable, not stale). Fetched 2026-07-23. The environment's WebFetch tool caps literal
  quotes at ~125 chars regardless of source (confirmed across 4 independent fetch calls,
  including the GitLab raw-file API endpoint, all hit the same cap) — so no tool in this
  environment can return byte-exact text; treat what follows as **corroborated wording**,
  reproduced consistently across independent fetches of both the rendered page and the
  raw source file, not a byte-diffed patch.
  - **Clause exists, current, and names Hermes explicitly**, same as
    `docs/fdroid-expo-research.md` §2.1 already recorded: *"The Android SDK, Flutter SDK
    and Hermes have permission to use official prebuilt binaries until Debian provides
    alternative solutions."* Confirmed independently via the raw `_docs/Inclusion_Policy.md`
    source (not just the rendered `f-droid.org` page the prior note relied on) — this is a
    stronger verification than the 2026-07-17 note, which flagged it as reproduced-but-not-
    independently-confirmed.
  - **New detail the prior note did not have**: the raw source additionally states
    *"Prebuilt SDKs (Android/Flutter) permitted [to] use scanignore until Debian packaging
    finishes."* — i.e. the Hermes/Android-SDK/Flutter-SDK exemption is implemented via the
    **`scanignore`** build-metadata field specifically, matching WAFRN's recipe (§2.4 of the
    research doc), which whitelists `node_modules/react-native/sdks/hermesc/linux64-bin/hermesc`
    under `scanignore`.
  - **Material scope finding — this changes the §13.8.1 confidence framing:** the named
    exemption (`scanignore`) is **specific to Hermes, Android SDK, and Flutter SDK by name**.
    It does **not** extend to `lightningcss` or any other JS-ecosystem build tool. The general
    rule stated immediately around it is stricter: *"All binary dependencies including JAR
    files must originate either [from] source, compilation, [or] Debian repository downloads."*
    lightningcss's survival in the WAFRN precedent rests on a **different, unnamed mechanism**
    — `scandelete: node_modules` bulk-stripping the entire JS dependency tree from what the
    scanner ever sees, not an explicit policy carve-out the way Hermes has. `docs/fdroid-expo-
    research.md` already draws this distinction correctly in §4 ("survives, on strength of
    precedent, not confirmed policy") — this ruling **confirms that framing was right and should
    not be upgraded**. Do not read the Hermes clause as also covering lightningcss; it doesn't
    name it, and the raw source's general-rule sentence argues the opposite absent the
    `scandelete` structural workaround.
  - **Ship-risk verdict for §13.8.1**: no downgrade, no upgrade. Hermes exemption: CONFIRMED
    from raw source, current as of 2026-07-23. lightningcss exemption: still **inferred from
    one precedent (WAFRN), not a named policy carve-out** — an actual RFP/draft submission to
    F-Droid remains the only way to get a binding ruling on lightningcss specifically, per the
    research doc's own §5.2 and the task's scope boundary (no RFP submitted this pass).
  **[recorded — independent re-verification, no material change to prior conclusion]**

- **2026-07-23 · JSI HostObject read shape (§13.2/§13.3, #30)** — Polled realtime
  reads are number-valued **properties** on the HostObject (`readonly bar_phase:
  number`), not `() => number` callables. `HostObject::get()` returns a jsi double
  directly; a callable shape would build a `jsi::Function` via
  `createFromHostFunction` on every property access, allocating a function per
  frame on the 60fps Reanimated worklet path — the one thing §13.3 forbids there.
  Rationale: ralph review of wave 2 — the method-call idiom reads more naturally
  but loses to the no-per-frame-allocation rule; fixed in the contract now so #31
  builds the native side against the right shape. **[recorded]**

- **2026-07-23 · TS workspace gate runs in CI (§13.6)** — Added a `test` turbo task
  + root script and a JS/TS CI job that runs typecheck, the architecture-rule lint,
  both one-owner generation drift guards (§13.7/§13.8.1), and every vitest suite,
  including the lint eval harness that proves the custom rules fire. Rationale:
  ralph flagged that the eval harness was a gate mechanically but not operationally
  — nothing (CI/turbo/scripts) invoked it, so it ran only when a human typed the
  command; the repo's §2 history bars claiming an unshipped gate, so the claim was
  made true rather than softened. Also retroactively wires Wave 1's vitest suites,
  which had never run in CI. **[recorded]**

- **2026-07-24 · Phase 3 opened; F1-M1 metronome store built (§5, §13.3, #40)** —
  Phase gate 2→3 cleared (device reading #33 PASSED). Stood up `docs/archive/phase3-tracker.md`
  and dispatched the one §5 task that clears headlessly: the core-state metronome
  config store. Everything else in §5 is design-gated (screens) or device-gated
  (background §5.6, soak §5.8). Store maps mutations 1:1 to TurboModule commands and
  holds no realtime value (§13.3). **[recorded]**
- **2026-07-24 · TurboModule Spec extended with 3 real ABI commands (§13.7, #40)** —
  Added `metronomeStop`/`setRamp`/`setBarMute` to `NativeKitbagCommands.ts`; the #29
  Spec had omitted them. They map to existing `kb_metronome_stop`/`set_ramp`/`set_bar_mute`
  in `kitbag_api.h` (ralph-verified against the header), so this is completing the Spec,
  not inventing bindings. Unambiguous gap → decided and recorded rather than stopped. **[recorded]**
- **2026-07-24 · D1 denominator C ABI gap deferred to #41 (§17 D1)** — The store and
  schema halves of D1 shipped; the C-API half (`kb_metronome_set_beats` numerator-only)
  was never built. Store held `denominator` as validated intent and `setBeats` sent
  the numerator, flagged honestly (no silent no-op). **Command chain closed 2026-08-04**:
  #41 landed the C ABI half and the denominator is now wired through the TS/Kotlin
  chain (vitest + typecheck; no device run, so no runtime proof). D1 itself is not
  done — §17.1 still owes the M3 time-signature stepper that edits both halves.
  Note the engine's grid/song-follow mode ignores the denominator by design
  (`metronome_grid.cpp:39`): 7/8 applies to the free-running click only.
  `perAccentSounds` (§5.3) and
  `countInBars` are likewise store-only intent (no engine command yet). **[recorded]**
  **Resolved 2026-10-14 (#110):** `perAccentSounds` and `countInBars` reach the engine.
  **Resolved 2026-10-30 (#193):** layout B's meter sheet edits both halves of the time
  signature, and §17.1 no longer lists the stepper.
- **2026-07-25 · Denominator scales the click rate; no separate click-unit control
  (§17 D1, #41)** — BPM stays **quarter-note referenced**: beat interval =
  `(60/bpm) × (4/denominator)`, so 7/8 at 120 clicks twice as fast as 7/4 at 120,
  and 6/8 clicks **six** times per bar, not two. Rationale: SPEC §17 D1 requires
  the beat interval to be a function of both numerator and denominator, which only
  the quarter-referenced reading satisfies. A product survey
  (`docs/archive/metronome-bpm-denominator-research.md`) found no standalone metronome
  ships this bare — the well-regarded ones pair it with an explicit beat-unit /
  click-unit control so compound meters can click the dotted-note pulse. **User decided against
  that control: six eighth-note clicks in 6/8 is the wanted behaviour.** So bar
  length stays `numerator × beat unit`, the ABI gains no click-unit parameter, and
  §17.1 gains no entry. Cost accepted: a user wanting the 6/8 dotted-quarter pulse
  halves the BPM by hand. **[recorded]**

- **2026-08-04 · M3 performance-surface gaps decided (§5.2, #46)** — Ten unambiguous
  gaps SPEC/design didn't state, decided during the M3 build (deviations recorded in
  `docs/archive/phase3-tracker.md`): (1) `MAX_LEDS_PER_ROW = 7` — the only simple ceiling
  satisfying both §5.2 data points (7 on one row; 16 as four rows of four).
  (2) Irregular-meter LED groupings: 5→3+2, 7→2+2+3, 9→3+3+3; 10, 11 and up chunk
  by 4. (3) Swipe fling = 140 ms of release velocity, capped ±40 BPM (§5.2 says
  only "coarse jumps"). (4) Denominator cycles on the badge face; −/+ step the
  numerator. (5) Tempo markings are the conventional Italian bands — the design
  mock prints ANDANTE at 124, which no conventional table agrees with; the screen
  shows ALLEGRO (**user ruling requested at sign-off**). (6) LED touch targets are
  gap-bounded (`hitSlopFor` caps at half the tightest gap) because §12.6's 48dp is
  unreachable for 26dp LEDs 8dp apart without overlapping hit regions
  (**user ruling requested: widen the design's gaps or exempt the criterion**).
  (7) Practice pill counts play time only and dies with the screen — persistence is
  §5.7/M8. (8) Poly row is display-only (no accent editing, never flashes): one
  accent table in the C ABI and no `current_poly_beat` on the HostObject; closing
  it is a later core-native change, not a screen fix. (9) No §12.6 first-use hint
  this task — swipe-anywhere and tap-to-type are currently undiscoverable; the
  preset row is the visible fallback; hint deferred. (10) `useMetronomeFrame`
  copies the #33 gate's worklet rather than importing it (§9.4 package boundary);
  deduplicating needs core-native to own the read-path accessor — filed as an M3
  follow-up, not done now. **[recorded]**
  **Superseded 2026-10-14 (#110):** (8), poly accents are editable.
  **Superseded 2026-10-30 (#193):** (1) and (9), by the layout B entry.
  **Superseded 2026-10-31 (#238):** (8), poly N against M.
  **Superseded 2026-11-01 (#276):** (7), sessions are recorded; the clock moved to the
  store in the 2026-10-27 notification entry.

- **2026-08-18 · M3 sign-off rulings: conventional tempo bands, LED row exempt from
  48dp (§5.2, §12.6, #46)** — The two rulings the M3 build left open (entries 5 and 6
  above) are decided: (1) tempo markings follow the **conventional Italian bands**,
  so 124 BPM reads ALLEGRO and `design/kitbag-metronome.html`'s ANDANTE at 124 is a
  mock error, not intent — the design file is binding on layout and tokens, not on
  that string. (2) The **LED row is exempt from §12.6's 48dp minimum**; the design's
  26dp LEDs at 8dp gaps stay as drawn and `hitSlopFor` keeps bounding the hit region
  at half the tightest gap. Widening the gaps was the alternative and was rejected:
  the LED row is a beat *indicator* first, its geometry carries the meter grouping,
  and overlapping hit regions would mis-assign accent taps — a worse failure than a
  small target on a control that has the preset row as a fallback. Both rulings match
  what M3 already shipped, so neither changes code. **[recorded]**

- **2026-09-26 · Completion-push rulings (§5.2, §5.4, §8.9, §12, D11, #56)** — Approved by
  the owner at the start of the Claude + GPT completion push: (1) the poly row **hides**
  when poly is off; (2) 4/4 shows **four evenly spaced, ungrouped LEDs**; (3) the Player and
  Play along get their own **metronome slots inside the one native engine** (one device,
  one clock), not a second engine and not app-side save/restore; (4) the metronome's
  All Songs screen **reuses Setlist Detail's list grammar**; (5) storage starts in an
  **app-owned base directory**, and a user-chosen SAF location is adopted by copy → verify
  → atomic switch → delete; (6) the GetSongBPM personal key is an **optional Settings
  field**, and no request is made without it; (7) stem/library failures render as
  **inline status cards** on the affected row; (8) Home ships as a **fixed hub** before
  edit mode; (9) landscape stays deferred (D13). **[recorded]**

- **2026-09-26 · Wave 0 implementation calls (§12.2, §13.1, #68, #69, #78)** — (1)
  `onDanger` resolves to `surface1`, not the specimen's `#fff`, which is 3.03:1 on dark
  danger; surface1 is 5.8:1 dark / 4.69:1 light. (2) Sheets dismiss on a downward drag
  past 25% of their height; the design only says "dismissible by drag". (3) Schema v8
  adds `setlists.active` (partial unique index) and nullable `song_presets.poly_accents`.
  (4) drizzle-orm's op-sqlite `transaction()` does not await its callback, so core-db
  owns a serialised BEGIN/COMMIT/ROLLBACK transactor and `openDatabase()` exposes
  repositories only. **[recorded; (1) and (2) await design sign-off]**

- **2026-10-13 · Tuner smoothing deviates from SPEC §10.2 (§10.1, §10.2, #117)** —
  SPEC §10.2 asks for a 3–5 frame median plus an EMA on cents, settling under
  150 ms. The tuning mode instead uses the parameters chosen for the tuner spec
  (`docs/tuner-functional-spec.md` P8/P9): each 85 ms frame's pitch is blended into
  the reading at weight 0.25 when within 70 c of it and replaces it otherwise, and a
  7-frame median is used only to hold the last reading after the note stops.
  Rationale: the smoothing favours a stable reading over raw settle time. Measured
  consequence: the first reading lands 85 ms after onset (one frame), but a +50 c
  step takes 7 hops (~300 ms) to read 45 c, so §10.2's <150 ms settle holds for
  onset, not for a pitch change within a note. SPEC §10.2's text is unchanged;
  reconcile it or overrule this. **[recorded]**

- **2026-10-14 · Tuner screen calls (§10.2, §12.8, §13.2, §13.3, #118)** — Decided by the
  integrator on the owner's delegation: (1) the in-tune lock fires `expo-haptics`'
  Android confirm haptic, which respects the system haptics toggle; no sound. (2) Schema
  v10 adds `tunings.instrument` (default guitar), because the instrument selects the
  native in-tune window. (3) Built-in tunings (Standard, Drop D, DADGAD, half-step
  down, bass 4/5, ukulele) stay read-only code constants; only custom tunings are rows.
  (4) The tuning picker, tuning editor and A4 sheets have no drawing, so they are built
  from existing primitives and await design sign-off. (5) The readout follows the
  design's true-cents caption ("−4 CENTS · TUNE UP") rather than the functional spec's
  step numbers; the needle's full scale is ±50 c. (6) The tuner does not wait for #109:
  app-shell opens the database through core-db's `openDatabase()` behind one runtime
  module, to be folded into #109's composition root when that lands. **[recorded;
  (4) awaits design sign-off]**
  **Resolved 2026-10-16 (#127):** (6) the tuner reads the shared `getDatabase()` in
  `app-shell/src/runtime/database.ts`.

- **2026-10-16 · Tuner needle and hold follow-up (§10.2, #118)** — Decided by the owner
  after testing the tuner on device: small errors read as large, and the needle never
  returned to centre. The tuner spec's P27 and §5 D1–D5 now set the values: ±220 c at
  80 % of the travel (supersedes the ±50 c in the 2026-10-14 entry), cents averaged per
  hop, a release hold that drains with string confidence (≈ 0.77 s, was 1.2 s), a return
  to centre on silence, and a 200 ms status dwell. SPEC §10.2's hold line is reworded to
  match. Implementation calls the spec leaves open: (1) the cents average
  also resets when the target note changes, so one note's error never bleeds into the
  next; (2) after silence the needle stays visible, dimmed, while it decays to centre;
  it is hidden before the first note; (3) the screen reader says "No note" once the
  reading clears. **[recorded]**

- **2026-10-27 · Metronome notification shows the practice clock (§5.6, #87)** — Decided by
  the owner after testing on device. The notification's elapsed time is the same clock
  as the app's practice pill, which now lives in the metronome store rather than the
  screen. Samsung's media card ignores text-only updates, so the time is carried by the
  card's seek bar, which it animates itself. Position is practice time; the bar's length
  is the next 10-minute block (10:00, then 20:00, …), so at each boundary it drops from
  full to 50 %, then 67 %, and keeps filling. `design/kitbag-metronome.html` draws no
  seek bar; this entry supersedes it for the system card. When both previous and next
  songs show, the tempo keys drop from the system controls. **[recorded]**

- **2026-10-28 · Metronome notification drops the seek bar (§5.6, #163)** — Decided by
  the owner, superseding the 2026-10-27 entry's 10-minute seek bar. Android 13+ draws a
  bar on every media-style card, even with no duration, so the notification is a plain
  one with its own button row; the media session stays for headset keys, and the
  lock screen shows the notification itself. The practice clock still runs in the app. **[recorded]**

- **2026-10-28 · Floating-point contraction off for the native core (#165)** — CI's
  ubuntu-26.04 GCC targets an FMA-capable CPU by default, so it fused `a*b+c` in our
  downbeat code and in QM's at different places, and the bit-identical equivalence
  checks failed in the last digit. `-ffp-contract=off` for every native target makes
  the rounding the source's, on any compiler default, including the phone's clang. The
  runner image is not pinned: the check is toolchain-independent instead. **[recorded]**

- **2026-10-27 · What "dropped or jittered" means for the soak (§5.8, §6.5, #88)** — SPEC
  sets no numbers, so the harness's limits were set by the integrator and live once in
  `native/audio_core/tools/soak/click_soak_types.h`. A click is jittered, and an interval
  is off, beyond 1 ms (the engine is sample-accurate; 1 ms is what onset detection on a
  recording can honestly claim). A click is dropped when its beat slot (±½ beat) is empty
  and doubled when a slot holds two. The mean tempo may differ from the grid by at most
  300 ppm (recorder and phone clocks are each within ~±100 ppm; 0.1 BPM at 120 is
  833 ppm). Against a song grid, every 8-click window's mean |offset| must be under 5 ms
  (one 256-frame block at 48 kHz is 5.3 ms). Open: an unlocked recorder's clock drift
  counts against the offset window over a long song, so §6.5 captures should record the
  phone's own output or stay short. **[recorded; owner may override any limit]**

- **2026-10-27 · Library and ambient analysis (§6.2, §12, §13.5, #160)** — Decided by the
  owner: (1) the Library is built before StemDeck import, and single-file import plus
  analysis come with it. (2) Analysis runs as a `WorkManager` task per §13.5 and survives
  the app being closed. Results are stored natively until the app acknowledges them, and
  a song whose analysis is interrupted twice is marked failed rather than retried forever.
  (3) Analysis must be memory-efficient: `kb_analyze_song` streams the file in two passes,
  and memory is bounded as `kitbag_api.h` states. Integrator calls: a song that analyzes
  to no beats is finished, not failed (`NO GRID` badge), and counts as analyzed. A song
  restored without a grid shows `NOT ANALYZED` until it is queued. A failed re-analysis
  keeps the previous grid and still counts as analyzed. The Home Songs count excludes stem
  songs, which have their own tile. Failure copy distinguishes missing file, unsupported
  format, interrupted and failed; native text never reaches the screen. **[recorded]**

- **2026-10-28 · How a StemDeck song is stored (§7.8, §11.2, #136)** — Integrator calls,
  schema v15. Bar marks are a BLOB of little-endian int32 pairs (beat index into the
  grid, beats per bar), packed like `downbeat_indices`, because they index the Float32
  grid and go to native with it. Sections are a JSON array in a TEXT column: they carry
  names and colours, nothing queries inside them, and a reader skips an entry it does not
  recognise. `lyrics_instrumental` is NULL only when the bundle had no `lyrics.json`, so
  "no lyrics" and "instrumental" stay apart. The beat grid is stored whole, even past
  `KB_MAX_GRID_BEATS`; the load path trims it to the cap (#161). A refused bundle
  copies nothing. A re-import asks first and replaces in one transaction, then deletes
  the old folder; a failed add deletes the new one. Stems are stored at the bundle's own
  sample rate; `kb_mixer_load_track` resamples them to the engine rate as it streams the
  decode (§4.1). That is how §7.1/§7.8's "resample on ingest" is met: there is no second
  resampler at import. **[recorded]**

- **2026-10-29 · The follow-mixer click ignores the latency offset (§4.7, §12.5.1, D16,
  #137)** — Decided by the owner: with `kb_metronome_follow_mixer` on, the metronome
  reads the mixer's song frame as is. Stems and click leave through the same output
  buffer, so the offset could only push the click off the stems; it exists to align
  with sources outside the phone. Follow mode now reads whole song frames only, so a
  grid beat a fraction of a frame before a loop end can no longer fire ahead of the
  wrap and stack on the loop start's click. **[user]**

- **2026-10-29 · Mixer frames are engine-rate song frames (§4.2.2, #137)** — The
  mixer resamples on load, so `kb_mixer_seek`, `kb_mixer_position` and the
  `kb_mixer_set_loop` points count frames at the engine rate (song time × engine rate),
  not at a stem's own rate. §4.2.2 said source frames; the code never did, and a
  44.1 kHz stem on a 48 kHz engine showed the difference. SPEC and the header now say
  engine-rate frames. **[recorded]**

- **2026-10-29 · The stem player takes the shared metronome (§7.3, D16, #137)** — There
  is one engine metronome. Opening a stem song, and turning its Click on, stop the
  metronome tool, running or paused behind its notification, through the metronome
  store and dismiss that notification, so its Play cannot restart the click on the
  stem grid. The follow-mode click itself stays the stem player's: the
  metronome store is not told it is running, and leaving the stem player stops it and
  clears the grid. **[recorded]**

- **2026-10-29 · Stem player facts, badges and level chip (§7.2, §7.5, #137)** — The key
  reads as uncertain below a key confidence of 50; the tempo reads steady at a
  stability of 80 or more, else variable **[recorded]**. Library stem rows carry BPM,
  key, GRID ✓ and STEMS ×N on a wrapping line under the title. Each stem row shows its
  level as a dB chip; tapping it or the row opens that row's fader, one row at a time,
  and the fader moves only on a drag **[user]**.
  **Superseded 2026-11-20 (#576):** the GRID ✓ and STEMS ×N on library stem rows, by
  the one grid icon entry.

- **2026-10-29 · The engine renders in slices of at most `kMaxBlockFrames` and sizes
  read-ahead from the device callback (§4.4, #137)** — Each read-ahead ring holds twice
  the callback width read at device init, capped at `kMaxReadAheadFrames`. The refill
  thread cannot run between slices of one callback, so the ring must hold all of it.
  Rings are sized once, so a reroute to a backend period wider than the ring (for
  example a move to Bluetooth) can still underrun until the song is reloaded.
  **[recorded]**

- **2026-10-30 · Stem player layout (§7.2, §7.3, §12, #137)** — The owner chose variant C
  ("Bottom dock") in `design/kitbag-stems.html`; for the stem player it
  supersedes `design/kitbag-ui.html` §04. Deliberately out: the BPM and key chips' speed
  and pitch actions (#138), count-in, and LUFS. Reset mix sets every stem and the master
  to 0 dB with nothing muted or soloed, and saves the stems. On one stem, mute and solo
  exclude each other: soloing a muted stem unmutes it, muting a soloed stem un-solos it.
  **[user]**

- **2026-10-30 · Renaming songs, stem songs and stems (§7.1, §7.8, #176)** — Schema v17
  adds `stem_sets.renamed` and a nullable `stems.name`; a re-import replacing the same job
  keeps the user's song name only when `renamed` is set, so a never-renamed song takes the
  new bundle's title. Stem names carry over by role, not position. Renaming a stem song
  writes both `title` and `song_title` and keeps `artist`. `RowText` titles and subtitles
  are single-line app-wide. **[recorded]**

- **2026-10-30 · Song notification (§5.6, §13.9, #177)** — One service (`PlaybackService`),
  one media session and one notification id serve the metronome and songs; a song card
  replaces the metronome's. Actions are −10 s, play/pause, +10 s and stop, with a seekable
  bar; stop rewinds, and dismissing a paused card is stop. `kb_player_*` gets no card until
  a single-song screen exists. The skip icons are fixed at 10 to match the in-app transport,
  so changing `SKIP_SECONDS` means redrawing them. **[recorded]**
  **Resolved 2026-11-19 (#515):** single songs play through the mixer (2026-11-07 entry), so
  `kb_player_*` still has no caller; they show the shared song card, and its Stop ends the
  session. The device check is open in #237.

- **2026-10-30 · Home and Library layout (§6.2, §12.4, #178)** — The owner chose variant B
  ("Two tiles, two screens") in `design/kitbag-library.html`; for the Home
  tiles and the Library it supersedes `design/kitbag-ui.html` §04. Songs and Stem songs are
  separate titled screens (`/library`, `/stems`) without filter chips; Setlists open from
  the Songs app bar. Rows sort by title and show title, length · BPM · key, and status
  badges; the analyzing badge reads `ANALYZING`. **[user]** A failed song's reason moves to
  its actions sheet. The Songs + opens the file picker directly, and a picked
  `.stemdeck.zip` still imports as a stem song with a notice. The empty state names
  only StemDeck bundles, the one format that imports. Not built: the mockup's filter icon, whose
  action it does not define, and the row menu's Add to setlist. **[recorded]**
  **Resolved 2026-11-20 (#549):** Add to setlist is built for stem songs; single songs and
  the filter icon are still not built.

- **2026-10-30 · Grid cap sized for whole songs (§4.2, §4.3.1, #161)** — `KB_MAX_GRID_BEATS`
  goes from 8192 to 65536: 5.4 hours at the analyser's 200 BPM ceiling, 9 hours at 120.
  The 8192 cap cut a 49-minute song at 184 BPM to 41 minutes of grid. The cap now buys
  only app-thread work and transient memory: 512 KB for the JNI analysis buffers and for
  the `set_grid` copy. The audio callback seeks the published grid by binary search, and
  nothing on it is sized to the cap. A longer grid still keeps its earliest beats, and
  `kb_analyze_song` reports that case only as `beat_count == beat_times_cap`. **[recorded]**

- **2026-10-30 · Metronome layout B supersedes the design file (§5.2, §5.3, §12, #175)** —
  The owner chose layout B from `docs/research/ui-survey-metronome-stems.md` and approved
  its reworked mockup, `design/kitbag-metronome-b.html` ("Chosen"), as the
  design for #175, #56, #81, #82, #171, #172 and #173. Where it differs from
  `design/kitbag-metronome.html` §02 the mockup wins: an app bar with Back; meter and
  notation subdivision chips instead of the steppers card; beat dots on their own row with
  a "1" marker; live status as stacked rows below the dots; ramp, mute bars,
  count-in, sound and poly in one Practice sheet instead of the four-chip row; a transport
  of setlist, Play and Practice with no stopwatch key; a first-use swipe hint; no glow
  behind the BPM numeral. This also settles #56's poly-off ruling: poly is armed in the Practice
  sheet, and while it is on a second row of smaller dots sits under the beat dots (owner,
  2026-10-30, "Poly · second dot row" in `design/kitbag-metronome-status.html`). The
  value-by-value table is `docs/research/metronome-b-parity.md`. The mockup also
  changes D9's row rule: a line holds up to eight dots and longer bars wrap at a group
  boundary (12/8 → two lines of 3+3). D9 asked for at least four per row; the new rule
  drops that minimum, so 9/8 wraps 6+3. The build's own seven-per-row cap
  (`MAX_LEDS_PER_ROW`) pushed the transport off a 360 × 800 screen at 56 dp dots. **[user]**
  The status rows and pulse marks come from `design/kitbag-metronome-status.html`
  (variant A and the Q6 draft, approved the same day): the mute cycle row, then the ramp
  row, two rows of height always reserved; count-in on its own row with what follows it
  below; the beat legend only while stopped; one mark per subdivision pulse under each
  dot, the sounding one in accent, driven from `bar_phase` on the UI thread. **[user]**

- **2026-10-30 · Screen stays awake while practising (§12.7, §13.9, #187)** — The screen
  stays on while the metronome runs, a stem song's mixer plays, or the tuner is listening,
  and may sleep on stop, pause, or leaving the tool. A metronome still running after you
  leave its screen keeps the screen on. The rule is one function, `screenStaysOn` in
  `app-shell/src/runtime/keepAwake.ts`, where #170's Settings toggle will gate it; until
  then it is always on. The window's `FLAG_KEEP_SCREEN_ON` is set through a
  `setKeepScreenOn` TurboModule command, not `expo-keep-awake`: that module is only linked
  through `expo`, and importing it from the `core-native` barrel would need a stub in every
  package's tests. The mixer's playing state is engine truth with no store copy, so it is
  polled once a second while a stem song is open. **[recorded]**
  **Resolved 2026-10-30 (#224):** Settings → Appearance → Keep screen awake gates it; a
  playing single song counts too (#315).

- **2026-10-30 · Songs filter menu (§6.2, §12, #178)** — The Songs filter icon opens
  variant A's menu from `design/kitbag-library.html`: filter by analysis status, sort by
  title, date added or BPM. This amends the earlier #178 entry, which left the icon out
  because its action was undefined. The menu is not built yet. **[user]**

- **2026-10-30 · Setlist navigation on the metronome (§5.4, §12, #205)** — Option D,
  with previous and next added (D2 in `design/kitbag-metronome-setlist.html`): the
  app-bar chip shows the song name over the setlist and position and opens the
  setlist's song list, which ends in Leave setlist; one-tap previous and next sit
  either side of the chip. Nothing is added to the screen body, so the busiest state
  still fits and swipe-anywhere stays on. A, B and C are rejected: B and C overflow by
  about 50 dp in the busiest state at 360 × 800. **[user]**

- **2026-10-31 · Clearing the loaded song (§5.4, #205)** — With no setlist active, the
  song chip opens a sheet with the song name, "Not in a setlist", Clear song and Open
  setlists. Clear song and Leave setlist both unlink the loaded song and keep the
  metronome's current settings, so nothing changes mid-play and nothing is written to the
  preset; the bar returns to "Metronome" and the plain Setlists chip. The loaded song is
  held in memory only, so a restart already starts with none. **[user]**

- **2026-10-31 · Output device lifetime (§4, §13.3, #198)** — The engine decides when the
  output device stops; JS never stops it on a release or a running-flag change. Holders
  are the metronome screen while mounted, the stem player while a song is open
  (backgrounded included) and the click-sound sheet while visible. Play intent keeps the
  device on, so pause or stop with a screen open holds the stream. With no holder and no
  intent, the watchdog stops the device after a 2000 ms idle grace. **[recorded — coordinator ruling]**

- **2026-10-31 · Settings gap rulings (§12.5, §12.5.1, #170, #100)** — Coordinator
  rulings, revisitable by the owner, so the Settings PRs can land without waiting on each
  gap; where `design/kitbag-settings.html` draws something it wins. Every pressable
  Settings row is at least 48 dp tall (§12.6); every other value keeps strict parity with
  the mockup. Q1: the Rig chip's idle label is a play icon and "Play · 100 BPM". Q2: while
  the metronome runs, the chip is disabled with a hint and never touches metronome state.
  Q3: volume snaps to 100% within ±3% of range, accessibility step 1%. Q4: the latency
  stepper repeats after a 400 ms hold, then every 50 ms, reusing StepControl's repeat if
  one exists. Q5 (revised 2026-11-01): the Output row shows the live route's stored offset ("· 0 ms"
  when none), or "· not saved" for an unknown or guessed route; `route_latency` cannot tell
  a calibrated offset from a stepped one, so the row never says "calibrated". Only the
  live route opens calibration, other routes show their stored offset. Q6: icons come from
  core-design `Icon` only: calibrate `timer-sync-outline`, remove missing `broom`, unless
  the design names one. Q8: Rig and Tools ship only once their native calls exist. Q9:
  tools that cannot be installed show SOON with no size label. Q10: Backup, Restore and
  Base directory rows are omitted until #84 and D11 are built. Q11: the Storage row is
  total bytes · total files; Remove missing files confirms with the count. Q12: the
  Practice readout comes from a core-db `practiceStats()`, empty state "No sessions yet";
  session writing is #80. Q14: calibration glows use existing tokens (accent opacity) or
  ship without and go to the owner. Q15: the calibration scatter auto-ranges to mean ±3
  SD, at least ±50 ms, one row, dots in tap order. Q16: a tap is usable within ±250 ms of
  its nearest click after dropping |z| > 2.5; ± is the sample SD; fewer than 8 usable taps
  gives "Not enough steady taps; try again"; an SD over 30 ms makes the button "Use
  anyway"; the thresholds live in one named module. Q17: output route identity is Lane A's
  call. Splash: the light and dark splash backgrounds are hand-copied hex in `app.json`
  and the Android `colors.xml` pair, and `splash.test.ts` asserts each equals the §12.2
  `bg` of its theme. Still open with the owner: Q7 (one switch look or two) and Q13
  (licence and attribution destinations, npm licences, BPM data credits). **[recorded]**
  **Resolved 2026-11-01 (#269):** Q8, Rig shipped.
  **Resolved 2026-11-01 (#272):** Q8, Tools shipped.
  **Resolved 2026-11-01 (#282):** Q10, Backup and Restore shipped.
  **Resolved 2026-11-19 (#500):** Q10, the Data folder replaced Base directory (D11).
  **Resolved 2026-11-01 (#276):** Q12, sessions are written.
  #170 stays open for its device check, including latency calibration on wired and
  Bluetooth output.

- **2026-10-31 · Settings section labels (§12.2, §12.6, #170, #189)** — Settings section
  labels use `theme.accentInk` (light: `accentDeep`), a contrast exception to the design's
  accent: the design value is about 3.7:1 on the light background at 10.5 px, under
  4.5:1. **[recorded]**

- **2026-10-31 · Native night mode and splash (§12.2, §12.5, #100, #170)** — The theme
  choice drives the native night mode (`setAppNightMode`), applied at JS start and on
  every return to `active`. expo-system-ui's activity `onCreate` resets the AppCompat
  night mode on every API level; below 31 that undoes the choice, hence the re-apply. On
  31+ it is harmless only because `app.json` `userInterfaceStyle: "automatic"` maps to
  FOLLOW_SYSTEM; changing that value would pin the theme. Below API 31 the cold-start
  splash cannot follow the in-app choice: the system draws the starting window from the
  manifest theme before any app code runs; no workaround. The About Version row is
  hidden on web, where no installed package has a version. **[recorded]**

- **2026-10-31 · Polyrhythm N against M (§5.2, §12, #203)** — Option A in
  `design/kitbag-metronome-poly.html`: the Practice sheet's Polyrhythm switch moves into
  the heading, with a "Poly [− N +] against [− M +]" row and a one-cycle strip below it;
  the song editor shows a Polyrhythm On/Off row, then Poly and Against rows when on. When
  Against equals the beats per bar it reads "4 bar" (in 4/4) and follows meter changes, so
  existing songs (M defaults to the bar) play as before. The main-screen poly row is drawn
  as in that file: pulses at their time across the bar, a ring on each cycle's start, a
  bracket over each cycle's span, and a redraw on the downbeat when the cycle does not
  divide the bar. B (one ratio value with a wheel sheet) and C (poly stepper with a
  Bar | Beats switch) are rejected. **[user]**

- **2026-10-31 · Metronome layout (§12, #243)** — The owner approved round 2 of the main
  screen's vertical layout: a taller BPM block, smaller transport buttons, dropdowns and
  beat dots with more room between them, the legend directly under the dots while stopped,
  and the practice-tools area bottom-aligned above the player controls. Drawn in
  `design/kitbag-metronome.html` §02, which supersedes the main screen's sizes and vertical
  layout in the B, status and poly files. **[user]** Where the build departs from the
  frame **[recorded — implementation]**: hit boxes are 48 dp, not the 51 / 53 the mockup
  notes give; the poly row keeps the 14 dp bracket band the mockup leaves out, so the
  minimum gap between the dots and the practice tools is 0 to fit 360 × 800 without a new
  scroll; the numeral is capped at 128 sp under font scaling, compact only; the new gaps
  apply in roomy too; dropdown padding is unchanged; and a lone status row takes the
  lower slot. 360×800, busy (16/16 + poly + two status rows) at font scale 1.15 scrolls
  by about 24 dp: while playing, the poly row sits behind the pinned status rows until you
  scroll, and a drag on the beat dots scrolls instead of changing tempo. The mockup's 16 dp spare
  does not survive the poly bracket band.

- **2026-10-31 · Subdivision accents: slot 0 and the sound (§17 D2, §12.5, #170)** —
  Global subdivision-accent patterns apply to off-beat ticks only: slot 0, the on-beat
  tick, never overrides the per-beat accents (accent / normal / muted), and a muted beat
  silences its accented ticks too. An accented subdivision tick plays the accent sound's
  accented click, not a louder normal sound, at a lower level than an accented beat
  (`kAccentedSubdivisionGain`, owner ruling 2026-10-31); unaccented off-beat ticks
  keep today's sound. **[user]**

- **2026-10-31 · Settings owner answers (§5.1, §12.2, §12.5, #170, #189)** — The owner
  answered the questions the Settings gap rulings left open. Q7: the switch drawn in
  `design/kitbag-settings.html` (bordered pill, accent-tinted track when on) is the only
  switch in the app; the older solid switch is removed. Q13: Licence and Source open the
  GitHub repository; Attributions lists the vendored native libraries, the fonts and the
  icon set; no BPM-data credits until that feature exists. Contrast: the light-theme
  section labels keep the darker `accentInk` exception. Q15 and Q16: the calibration
  thresholds recorded in the Settings gap rulings are confirmed. Q18: global subdivision
  accents apply to off-beat ticks only, since slot 0 is the on-beat click with its own
  per-beat accents, and an accented tick plays the accent sound. **[recorded]**

- **2026-10-31 · Home edit mode (§12, §12.4, §12.6, #113)** — Option B in
  `design/kitbag-home-arrange.html`: Edit, or a long-press on a tile, opens an Arrange
  sheet with one row per tool (drag handle, 1×1/2×1 size toggle, hide), and hidden tools
  sit in a Hidden section with Show. The Home grid never moves while editing. Reorder is
  handle-only, for the same stage-safety reason as `kitbag-metronome.html:447`: a
  long-press must not become an accidental reorder. A (launcher-style whole-tile drag) and
  C (in-place handles with a toolbar) are rejected and kept as reference in
  `docs/research/mockups/113/`. B has no separate pin: #113's "pin or hide" is covered by
  order plus hide. The binding
  file draws the sheet as the shared `Sheet` renders it (padding 14, header gap 12, 36-wide
  grab bar, the code's scrim). **[user]**

- **2026-10-31 · Explicit save for live edits (§5.4, #212)** — Live edits to a loaded song
  never write it; nothing autosaves, and a visible mark shows unsaved changes until Save.
  This matches what the app already does: only the preset editor's Save and "Save current"
  write a song. §2.1's "live-BPM autosave" row is the Flutter-era audit and stays as
  history. The mark, where Save lives, Revert and what a step does to unsaved edits wait
  on the owner's pick of a design. **[user]**
  **Resolved 2026-10-31 (#212):** decided in the 2026-10-31 "Unsaved changes on a loaded
  song" entry.
- **2026-10-31 · react-native-svg for the x/8 flagged eighth (§12, §13.8, #212)** — Approved
  as a dependency for one glyph: the flagged eighth that the subdivision chip and tile draw
  for one click per beat in x/8, copied from `design/kitbag-metronome-b.html`. MIT; its
  Android module depends only on React Native and Fresco, so nothing proprietary reaches
  F-Droid. No other icon moves to SVG. `@types/react-dom` joins core-design's devDependencies
  for the render test; react-dom and react-native-web were already pinned by app-shell. The
  subdivision sheet's ×1 tile draws the glyph under x/8 too, extrapolated from the chip,
  since the design's tile grid shows only x/4. **[recorded]**

- **2026-10-31 · Unsaved changes on a loaded song (§5.4, §12, #212)** — Nothing
  autosaves. Option A in `design/kitbag-metronome-unsaved.html`: an accent dot after the
  song name on the metronome's song chip while the live settings differ from the loaded
  song, with Save and Revert side by side in the loaded-song sheet and the setlist song
  list's NOW row. Save overwrites the song silently, without a confirm; Revert reloads the
  saved song. Stepping (app bar or media notification), loading another song, Leave
  setlist or Clear song with unsaved changes discards them as before and shows a
  non-blocking 6 s snackbar, "Changes to <song> not saved", whose Undo re-links the song
  and restores its unsaved live settings; it never delays Next. B (Save button in the app
  bar) and C (chip context line reads "Unsaved") are not chosen and are kept as
  reference in `docs/research/mockups/212/`. **[user]**
- **2026-10-31 · A mid-song latency change in grid mode drops the crossed beats (§4.7, #245)**
  — When the offset moves a song grid's position forward, the click jumps straight to its
  new position: no catch-up burst for the beats the change crossed, the same way the stems
  jump. **[user]**
- **2026-10-31 · A backward latency change in grid mode re-seeks only by a whole beat (§4.7, #245)**
  — When the change moves the position back by at least one grid interval, the click
  re-seeks with the song as the stems do, and the beats from there replay. A smaller
  backward change waits for the next beat that has not sounded, so no beat sounds twice.
  The interval is the spacing of the two beats the cursor sits between. **[user]**

- **2026-10-31 · Calibration window and the ±300 ms limit (§12.5.1, #170)** — A tap's
  deviation is only known to within one beat, so the taps are first unwrapped around
  their circular mean; the ±250 ms usable window is then centred on the run's median
  deviation, not on 0, followed by the 2.5 SD drop. The click stays at 100 BPM. A result
  whose mean, or mean ± its SD, lies past `KB_LATENCY_OFFSET_MS_BOUNDS` (±300 ms) is
  refused with "Latency is at the limit Kitbag can correct" instead of a number, so no
  stored offset is ever outside the bounds. The mean ± SD check applies only to a steady
  run (SD ≤ 30 ms); an unsteady run whose mean is inside ±300 ms gets "Use anyway"
  (owner ruling, 2026-10-31). At 100 BPM a steady route past ±300 ms cannot be told from
  one a beat away, so with a tight spread it is stored as the nearer offset (+320 ms
  reads as −280 ms); the owner accepted this. **[user]**

- **2026-10-31 · Tools screen and tool switches (§9.3, §12.5, #170)** — The Tools screen
  lists only the built tools, each with an on/off switch, read from the Home registry
  (`HOME_TOOLS`), never a second list. It has no Get or SOON rows, and the Settings row
  reads "N on". Off is separate from Arrange's Hide. Off removes a tool everywhere: its
  Home tile, its Arrange row, its routes (a route to an Off tool goes back to Home), the
  Continue card and links from other tools. Hide only removes the Home tile. Nothing is
  deleted, and a tool turned back on returns to its place in the Home layout. One tool
  always stays on. `design/kitbag-settings.html` still draws Get and SOON rows; they are
  not built. **[user]**
  **Superseded in part 2026-11-27 (#722):** Tools also lists downloaded tools and tools to
  download, with sizes (`design/kitbag-tools.html`).

- **2026-11-01 · Turning a tool Off stops it (§9.3, §12.5, #170)** — Off means disabled
  everywhere, so switching the metronome Off stops it and drops its notification, and
  switching Stem songs Off closes an open stem song, which stops it and hides its
  notification. Coordinator call; the owner may overturn it. **[recorded]**

- **2026-11-01 · More tools opens Tools (§9.3, §12.4, #170)** — Home's "More tools" row
  opens Settings → Tools. Coordinator call; the owner may overturn it. **[recorded]**
  **Superseded 2026-11-26 (#617):** More tools lists hidden tools.

- **2026-11-01 · Poly ratio label goes right first (§5.2, #243)** — The label follows the
  last poly dot at 18 dp, then sits 8 dp left of the row, then above it. It follows the
  owner-approved round 2 frame (`design/kitbag-metronome.html` §02) rather than the poly
  file's left placement. **[recorded — coordinator ruling]**

- **2026-11-01 · Stem player sections and lyrics layout (§7.7, #139)** — Layout C from
  `docs/research/mockups/stems-sections-lyrics.html`: a Mix | Lyrics switch, with sections as
  a card scroller. Bundle section colours are ignored. The song facts show no loudness.
  Holding a section over a custom A-B loop replaces it, with Undo. Retime mode at
  0.75×, restoring the speed on exit, is ruled here and built in #299. The data and state
  layer landed first; the screens are bound by `design/kitbag-stems-sections.html`. **[user]**

- **2026-11-01 · The Settings click-volume slider sets on a tap (§12.5, #170)** — A tap on
  the Click volume track sets the level there, and a drag keeps the thumb under the finger;
  the unity detent stays. This departs from the drag-only stem faders (2026-10-29, #137)
  because it is a single settings control, not a live mix where a stray tap would jump a
  playing level. The stem faders are unchanged. **[coordinator — emulator round; the owner
  may overturn]**

- **2026-11-01 · Count-in per song or on every song (§5.3, #265)** — The
  `design/kitbag-metronome.html` §03 chip "Count in on every song" sits in layout B's
  Practice sheet, under the Count-in section; off means per song. The choice and the
  live count-in persist as `preferences` keys, with no migration, and travel in a backup
  category scoped to count-in (`countInSettings`), not a general preferences dump.
  **[recorded — coordinator ruling]**

- **2026-11-01 · Transport Stop pauses a practice session; End on the pill ends it (§5.7, #80, #85)**
  — The metronome has only Play/Stop, so Stop cannot double as the session end. Stop
  pauses; the pill's reset becomes **End**, which ends the session and opens the summary;
  leaving the metronome screen with played time also ends it. A phone call or going to
  the background never ends it. Longest stretch is shown in the summary only, so the
  schema does not change. **[owner]**

- **2026-11-01 · Small text contrast (§12.2, #189)** — Text under 18sp holds 4.5:1 on
  every ground it sits on, in both themes. `text2`, `text3` and light `accentDeep` move in
  lightness only to clear it, and the `text2` step stays above `text3`. Accent-coloured text
  uses `accentInk`, generalising the Settings section label exception; `accent` is
  unchanged for fills and icons. **[recorded]**
- **2026-11-01 · Accent icons on tinted fills (§12.2, #189)** — In light, an accent icon on an
  accent-tinted fill uses `accentInk` so it holds 3:1; light `accent` is 2.76:1 on
  `activeControlFill`. **[recorded — coordinator ruling]**
- **2026-11-01 · Text fills, feedback inks, decor and the text2 step (§12.2, #189)** — An
  accent fill that carries text uses `accentDeep` in light (`accentTextFill`); plain fills
  and icons keep `accent`. Red, amber and green used as small text take darker light-only
  inks (`redInk`, `amberInk`, `greenInk`); fills, icons and borders keep the base token. The
  previous `text3` values move to a `decor` token for non-text marks, so they look as
  before. `text2` moves further from `text3` for a clearer step. **[user]**
- **2026-11-01 · The text2 step and decor (§12.2, #189)** — The owner asked for `text2` about
  1.8:1 over `text3`, and kept `decor` under the 3:1 non-text bar in both themes (down to
  about 2.3:1, light on `surface3`) so those marks look as before. **[user]** Light meets the step: `text2` `#433F4B` is
  1.83:1 over `text3` and 1.59:1 under `text`. Dark falls short at 1.58:1 over `text3` and
  1.59:1 under `text`: `text3` cannot drop below its 4.5:1 floor on the setlist NOW row, and
  1.8:1 would leave `text` only 1.39:1 above `text2`. **[recorded]**

- **2026-11-01 · Current-bar ring pulled inside the cycle gap (§12.2, #264)** — The
  status row's current-bar ring is a 1.5 dp outline with no offset, so it reaches 1.5 dp
  past its cell and a visible gap stays against the 3 dp cycle gap. At 340 dp the old
  3.5 dp reach overlapped both neighbours. The 3 dp gap is kept. This departs slightly
  from the design files, which draw the overlap. **[recorded — coordinator ruling]**

- **2026-11-01 · Notification permission and the playback card channel (§5.6, §12.5, #277)**
  — Kitbag asks for the notification permission on the first playback start, not at
  launch, with one line saying why: the playback card in the shade and on the lock
  screen. Declining keeps playback working and Kitbag does not ask again on later starts;
  Settings offers one retry route. The metronome and stem song cards move to DEFAULT
  importance with no sound, vibration or heads-up, so they show expanded in the shade and
  on the lock screen instead of under Silent. **[user]** Playback starts at once and the
  prompt appears alongside it. Back or a tap outside the prompt counts as Not now. The
  prompt is remembered only once answered, so a prompt cut off by the app closing comes
  back on the next start. The system dialog counts as asked once it answers, including a
  first denial; a permission already granted at the first start also counts as asked. A
  blocked answer opens the app's system notification settings, since it
  can come back with no dialog shown. Android keeps an existing channel's importance, so
  the cards move to new channel IDs and the LOW ones are deleted. The ask state (never,
  declined, asked) is a device-local `preferences` key with no migration and is not
  carried in a backup. **[recorded]** The Settings row is "Notifications" in Appearance,
  under Keep screen awake, reading "On" or "Off". Off has a chevron: it shows the system
  dialog if Kitbag has never shown it, including after Not now on the prompt, and
  otherwise opens the app's system notification settings. On does nothing. **[coord]**

- **2026-11-02 · Leaving the metronome ends a practice session only when stopped (§5.6, §5.7, #85)**
  — Leaving the screen with the transport stopped and at least 1 s played ends the session,
  and its summary shows on the next metronome visit. Leaving while playing keeps the same
  session running, since background practice counts. A session stopped from the notification
  while away stays open until End or the next stopped leave. **[coord]**

- **2026-11-02 · Solid ends on muted bar cells (§12.2, #264)** — The status file draws a
  muted cell as a fully dashed 1.5px outline: `tx2` in the status strip, `decor` in the
  Practice sheet preview. Both now ship a dashed outline with solid left and right edges
  in the same colour. Android does not anchor dashes at the corners, so narrow dashed cells
  lose their ends and a run of muted cells reads as one dashed bar. This departs from
  `design/kitbag-metronome-status.html`. **[recorded]**

- **2026-11-02 · Predictive back stays off (§12, #191)** — The app manifest keeps
  `android:enableOnBackInvokedCallback="false"`. An open stem fader and an inline stem
  rename take Back through React Native's `BackHandler` to collapse or cancel before the
  screen pops, as the sheets do, and predictive back must not bypass them. Any keyboard
  dismissal without a blur (the IME hide key, the nav-bar chevron, Back) cancels the
  rename, because the app cannot tell these apart. **[user]** In React Native 0.83.6,
  `BackHandler` listeners run only from `ReactActivity.onBackPressed()`.
  On Android 16 with targetSdk 36, which the build takes from React Native's version
  catalog, `ReactActivity` registers an always-enabled `OnBackPressedCallback` that calls
  it, so the handlers run with or without the flag. Below Android 16 it registers none, and
  Android 13 to 15 stop calling `onBackPressed()` once an app opts in (Android's documented
  behaviour, not read in source): Back would skip every `BackHandler` handler and leave the
  app. **[recorded]**

- **2026-11-02 · Text at 200% font scale (§12.6, #192)** — The stem player's name column
  keeps the mockup's 58 dp at the default text size and grows by the font scale above it.
  The name keeps `numberOfLines={1}`, so a long name still truncates, as the ruling
  accepts. **[user, 2026-10-30]** Stem names and Master use the #287 fit: above the default
  scale they shrink to the column, never below their design size, before truncating;
  at the default scale they do not shrink. **[coord]** Not yet seen on a device.
  App-bar icons (back, search, add, the metronome bar's
  keys) grow with the font scale up to 1.5×. The 48 dp buttons alone would allow about
  1.84× for the largest bar glyph (26 dp); 1.5 is a judgement, not measured, so a glyph keeps padding
  inside its button and does not outweigh the bar title beside it. Other icons stay at
  their design size, since most sit inside fixed-size controls. The app-bar title stays
  on one line and shrinks to fit before it truncates: at the default scale down to
  `appBarTitleMinSize`, above it never below its design size, then ellipsizes. The fit is computed in JS
  (the #287 entry on the measured title floor). **[coord, 2026-11-02, #287 — the owner
  may overturn]** The metronome's status rows grow by the font
  scale and hold at most two lines. Android pads each line to the font's bounding box
  (about 1.4 em), so two lines at 2.0 leave under 1 dp to spare in the grown row; a grown
  row adds the progress bar's 3 dp below its text. Computed from the fonts' bounding
  boxes, not measured; needs a device check. A wider row wraps onto its
  second line rather than truncating. Above the default scale the status stack leaves the
  scrolling body and sits directly above the transport, so a body that overflows cannot
  push it out of view. Stopped it is one row tall. Running it
  is as tall as the rows the armed tools show in that phase: none with nothing armed, and
  it drops a row once a beat has played outside a count-in (#319). A row that can show is
  reserved from Start; a tool turned on mid-run can cover pads while its sheet is open.
  `kitbag-metronome-status.html` reserves two rows so that nothing moves; above the default
  scale nothing moves without that reservation, because the stack is out of the body.
  Coordinator call; the owner may overturn it. **[recorded]** Start and Stop leave the scroll
  view's frame and content height alone (#304): the frame runs to the transport's gap in
  every stack size and a clip follows the stack. Android lays out a scroll view before its
  content, and the offset clamps to the stale range in between, so resizing the viewport on
  Stop would lose the scroll position. Running, the content pads by the two-row stack and
  its gap; stopped, by that less the legend's modelled height, so scrolling to the end with
  fewer rows shows the same blank below the dots as the two-row range leaves. The slack
  models one legend row, so any legend that wraps leaves the stopped range longer than
  running, and Start at scroll end moves the body. It happens at scroll end only. The
  measured case is 2.0 with poly on, about 48 dp. Coordinator call; the owner may
  overturn it. **[recorded]**
  On a small screen at 2.0 the beat dots then sit below the fold and are reached by
  scrolling the body (coordinator call, 2026-11-02, open to owner review). Above the default scale
  a segmented control's options and the sound picker's items take their label's width
  and never shrink below it, since Android wraps a squeezed label mid-word; what does
  not fit on one line wraps onto further rows inside the track or grid. A `fill` track
  wider than its row takes a line of its own and shrinks to it; in a column parent a
  track without `fill` takes the parent's width and wraps inside it, while in a row
  parent, such as an edit row, it is as wide as its options on one line and moves to a
  line of its own rather than wrapping, so one wider than the whole row would overflow.
  Wrapped rows of options sit far enough apart that
  an option on a row between two others reaches a 48 dp touch target from the gaps alone,
  so a wrapped track is taller than its options; the first and last rows reach into the
  track edge and the neighbour gap as a single row does. In the preset editor the
  Count-in and on/off tracks reach through their edit row's padding, 47.5 dp counted on
  the option's 1.0 height, and the ramp unit track, which shares the gap above it with
  the stepper it wraps under, 40 dp. At 2.0 the option's text doubles, so the real
  targets are larger; that they reach 48 dp is an open device check. At 1.0 the options stay equal
  widths and the picker keeps its columns. A stepper's value-to-suffix gap grows with
  the font scale. The click volume row lets its slider and readout drop below the label
  above the default scale rather than wrapping them beside it. Library and
  output-route rows drop their one-line limit above the default scale. **[recorded]**
  Only while the text is scaled, the tempo nudge keys (−10 to +10, TAP) keep
  `inset.presetLabelH`, 4 dp, between label and edge. **[coord, owner may overturn]**
  Their labels stay on one line through the #287 fit: at the default scale they do not
  shrink, above it they shrink to the width left by that padding, never below their
  design size, then ellipsize. **[coord]** Computed against the 360 dp emulator bounds, not
  yet seen on a device.

- **2026-11-02 · Metronome card is media-style, with no setlist skips (§5.6, §13.9, #284)** —
  Decided by the owner (ruling via coordinator, 2026-11-02); supersedes the 2026-10-28 #163
  entry for the metronome card. #284 asks for the media notification style: One UI with
  icons-only lock-screen notifications shows a player only for a media-style notification
  tied to an active media session, and stock Android puts only those in the shade's media
  area. Android 13+ draws a seek bar on it again; no duration is published, so it is greyed
  and cannot be dragged, which the owner accepted. The card and session never carry
  previous or next, setlist or not; songs step in the app only. The card is always −, play
  or pause, +, stop. On Android 13+ the system builds the controls from the session's
  playback state: play/pause from the state, and with no skip actions the custom actions
  (minus, plus, stop) fill the slots in that order, giving [−][▶][+][Stop]. Before 13 the
  notification's own actions draw, and the compact view is −, play or pause, +. The session
  always offers play, pause, play/pause and stop, so headset keys work in either state; it
  opens with the first card and is released when the last card goes, not when the service
  ends. Also retires the notification step in the 2026-10-31 #212 entry and the tempo-key
  rule in #87; kitbag-metronome.html §04 and kitbag-metronome-unsaved.html Frame 4 are
  edited to match. **[user]**

- **2026-11-02 · Back on the practice summary saves the session (§5.7, #85)** — Back,
  a downward drag past the dismiss threshold and a tap outside the sheet all save the
  session, as the non-destructive default; Discard stays an explicit button. The sheet
  takes all three through one dismiss path. The save is idempotent per session, so a
  second Back during a save writes nothing more. A failed save leaves the summary pending
  and on screen with "Try again". This replaces the earlier choice that dismissing kept
  the summary pending for the next visit. **[coord]**

- **2026-11-02 · Content is capped at 600 dp wide, centred (§12, #190)** — On screens 600 dp
  wide or more, every screen and every sheet is capped at `layout.maxContentWidth` (600 dp)
  and centred; sheet scrims stay full width. No design exists for 600 dp and wider, and
  uncapped screens stretched their tempo rows, sheets and transports across the width.
  **[coord — the owner may overturn]**

- **2026-11-21 · Tablet width keeps the capped phone column (§12, #598)** — The owner
  confirmed the cap above in place of a tablet layout: wider than 600 dp, every screen
  and sheet stays one centred column of `layout.maxContentWidth`, with no per-screen
  tablet layout, and phones are unchanged. That includes the stem player, the song
  player, the queue sheet and the metronome, which keep the centred column as they are.
  The column's edge is invisible on the shared background, so once the cap applies the
  list add button and list-row dividers pull in to the `space.screenInset` search
  inset. In-screen scrims at tablet width are tracked in #602. **[owner]**

- **2026-11-02 · APK size target re-set to 30.6 MB (#49)** — The release APK target is
  30.6 MB (30,648,062 bytes, arm64-v8a release), the size measured after the font cut,
  replacing the earlier 25 MB; the baseline is release v0.26.2 at 33,411,826 bytes. The
  remainder is uncompressed native libraries (20.03 MB) plus the Hermes bundle, kept
  uncompressed on purpose as Android's default (uncompressed libs load in place; the
  bundle is memory-mapped). Compressing them was declined; the cut taken is the 17
  unused font files. Breakdown: [#49 comment](https://github.com/PinetheApple/kitbag/issues/49#issuecomment-6575336455).
  **[owner]** Superseded on 2026-11-27: native libraries are now compressed (#657, #692).

- **2026-11-02 · Per-release F-Droid changelogs (§13.8, #61)** — Each release writes
  `metadata/en-US/changelogs/<versionCode>.txt` from the ```` ```release-note ```` block
  every PR body carries (one user-facing line, or `NONE`). The release job commits it
  as the bot on a commit off `main` and pushes only the tag; nothing is pushed to
  `main`. F-Droid reads metadata from the tagged commit, so the file must be in it.
  Pushing to `main` instead would need a ruleset bypass for the release job and
  possibly a new credential; tagging off `main` needs neither. `version.sh` works
  unchanged through plain reachability; only `changelog.sh`'s full regeneration
  re-tags each release at its parent on `main`. **[owner]**

- **2026-11-02 · The `Release note` check is required on `main` (#61)** — A PR merges
  only with a ```` ```release-note ```` block holding a user-facing line or `NONE`; the
  coordinator adds the check to the `main` ruleset at merge. PRs opened by a bot
  (author type `Bot` or a `[bot]` login) pass as `NONE`, so dependency updates never
  block on a note. **[owner]**

- **2026-11-07 · A section tap during a stem loop (§7.7, #139)** — A tap on a section that
  starts outside the active loop clears the loop and jumps, with the same Undo as holding a
  section over a loop; a tap on a section that starts inside it just seeks.
  **[coord, owner may overturn]**

- **2026-11-07 · A re-import keeps a lyric retiming only over the same lyrics (§7.8, #139)** —
  `replaceStemBundle` keeps `lyrics_retimed` when `lyrics_synced` is unchanged and drops it
  otherwise. A plain-only retiming also needs `lyrics_plain` unchanged, since its times index
  the plain lines. **[coord]**

- **2026-11-07 · Lyric retimings are not backed up (§7.7, #139)** — No backup category covers
  `stem_sets`, so a retime is lost on reinstall along with the stems, and Restore leaves it
  untouched. **[coord]**
  **Superseded 2026-11-19 (#479):** stem song settings, retimings included, are backed
  up; the stem audio is not.

- **2026-11-07 · Retime pins the pad when its body overflows (§7.7, #139)** — When the retime
  body overflows, at any font scale, the tap pad, Undo tap and Shift all lines stay pinned and
  only the lyric lines scroll. Done and next lines scroll with the rest. Scrolling the whole
  body is the wrong default: 3 of 3 drags starting on the pad recorded a tap, and the pad moved
  120–160 dp between lines. Taps stay on touch-down. A body that fits stays as drawn. Once a
  session overflows it stays pinned until it ends, so the layout cannot flip between lines.
  When the lines left would hold fewer than two rendered current-row lines and their margins,
  about 93 dp at font scale 2.0 on the emulator, the whole body scrolls instead so everything
  stays reachable; 360x800, about 98–124 dp of lines, stays pinned. Coordinator call; the owner may overturn it. **[recorded]**

- **2026-11-07 · Loop note placement (§7.7, #139)** — The note stays right as drawn while that
  clears the A and B flags, then moves left of them if that clears, then onto its own row above
  them, which makes the lane taller. It is worked out from measured layout and the loop's
  bounds, so it changes only when the loop or the layout does. `design/kitbag-stems-sections.html`
  draws only the first. **[recorded]**

- **2026-11-07 · `lyrics_retimed` format (§7.7, #139)** — `{version: 1, times}`, one time per
  line for synced lyrics, or for the first lines tapped of plain-only lyrics. **[coord]**

- **2026-11-02 · One chevron app bar on every screen (§12, #287)** — Every screen with a
  back control uses the chevron back, not the full arrow **[user, via coordinator]**. The
  shared bar is one core-design component: 56 dp tall, flush under the status bar, the
  chevron and every icon action in real 48 dp keys, and the `appBarTitle` title; chip and
  button trailing controls keep their ≥48 dp hit areas. The binding design files are
  edited to match. **[coord]**

- **2026-11-03 · App-bar titles fit by a JS-measured floor (§13.8, #287)** — Read in
  the source, not seen on a device: on RN 0.83.6 with the new architecture, Android
  ignores `minimumFontScale`. `TextLayoutManager.kt:799-812` reads only
  `PA_KEY_MINIMUM_FONT_SIZE`, with a 4 dp default floor (`:922-923`);
  `conversions.h` `toMapBuffer` (`:1042-1058`) never sends `minimumFontScale`, which
  only the old renderer's `ReactTextShadowNode.kt:79` used; and `minimumFontSize`
  cannot be sent from JS, since `TextNativeComponent.js` does not list it in
  `validAttributes`. So `adjustsFontSizeToFit` shrank titles toward 4 dp. Also read
  in the source: `TextAttributeProps.kt:169` rounds the font size up to whole px, and
  `PixelUtil.kt:44` scales sp nonlinearly on Android 14+, so a size fitted in
  proportion can still render a few px too wide. Ruling A **[coord]**: one
  core-design helper (`useOneLineFit`, with `nextFitCandidate`, `oneLineFloor` and
  `fittedStyle`) measures the label offscreen and sets its size in JS. It measures at
  the design size, re-measures at the proportional size, then takes secant passes
  through the last two measurements, at most three settle passes in all, stopping at
  the first fit or at the floor; after the cap it shows the last candidate with an
  ellipsis. The label stays invisible on mount until settled, so it never shows at
  the design size and then shrinks; when its text changes in place, the previous size
  stays shown until the new text settles. It restarts on a width change, on a text
  change, and when a settled measurer re-lays out at a new width, as after a late font
  load or a font-scale change. Tracking scales with the size, so the measured and the
  shown label match. Below the floor it ellipsizes on one line. The floors still hold
  as rendered sizes: they fall in the converter's linear range (8.5 sp at 2.0), not
  checked against the converter tables. Floors as ruled: `appBarTitleMinSize` at a
  font scale of 1.0 or less, the design size above it. Home
  tool tiles use the same helper, with their floor at `homeTile.titleMinScale` of the
  tile title's design size; no `adjustsFontSizeToFit` or `minimumFontScale` is left.

- **2026-11-07 · A row tap opens paused (§6, #297)** — A row tap opens the song paused and
  Play starts it, as the stem player does. Coordinator call; the owner may overturn it.
  **[recorded]**

- **2026-11-07 · A refocused player reopens paused at the start (§6, §7, #297, #321)** — A
  player holds the mixer until another player displaces it; only a focused player acquires.
  A lower song or stem screen whose session a
  screen above displaced reopens its own song when it regains focus, paused at the start,
  as #316's reopen does; position and loop are not restored. A screen that kept its session
  does not reload. Blur releases nothing, so a non-player route over a player keeps it playing. Row taps
  use `router.navigate`, so a double tap on one row keeps one route; taps on two rows stack.
  Coordinator call; the owner may overturn it. **[recorded]**

- **2026-11-11 · A ready song outlives its player (§6.3, #297)** — For the single-song player
  this supersedes "Blur releases nothing" above: leaving the player releases its hold but a
  ready song keeps playing, with its click, behind the mini-player. A song still loading, failed
  or missing closes with its last screen. Only Stop, the mini-player's close, another player
  opening, switching the tool off, or deleting the song (from Songs or from Storage) end it.
  A rename or any library refresh updates the session's title, artist, BPM and analysis
  status, so the bar follows. Reopening the live song attaches as it is, playing stays
  playing, and re-reads those facts; if the song is gone by then, the player shows it as
  gone. The bar hides while another screen covers Home or Songs and returns only once its
  own screen has finished appearing, so it cannot be tapped mid-pop. **[recorded]**
  **Amended 2026-11-26 (#612):** deleting the song the mini-player shows, single or stem, pauses
  it at once and moves on as Next does, keeping the play state: a playing song hands over playing,
  a paused one opens the next song paused. With nothing next the mini-player closes. A tap on
  the mini-player does nothing once its song has left the library.

- **2026-11-07 · A single song is a one-track mixer song (§4.1, §6.3, #297)** — The song
  player drives `kb_mixer_*` with the song on track 0, plus `setGrid` and
  `metronomeFollowMixer(true)`. `kb_player_*` stays in the ABI, and no transport or store
  code uses it. The mixer already has the loop, its crossfade and follow-click, and #138
  adds its stretch stage to the mixer; extending the player would duplicate all of them.
  Count-in before the lock is parked on #298: under a grid the engine skips it, and a
  JS-timed handoff was ruled out.
  **[recorded — coordinator call, owner may overturn]**
  **Resolved 2026-11-20 (#546):** a single song counts in when Play starts it from the top.

- **2026-11-07 · App-bar titles above the default text size (§12.6, #303)** — Amends the
  2026-11-03 #287 entry's floors. Over an artist line the title's floor is never below the
  artist's size, so a floored title does not read smaller than the line under it. Above the
  default scale a title clears a trailing chip by `space.controlGap` and, with nothing after
  it, ends at `space.screenInset`; at 1.0 neither moves. Android reserves an ellipsis with
  the text view's own paint, which `ReactTextView.setFontSize` sizes in dp while the text
  draws in sp, and whose typeface is never set. So the reserve depends on the default face
  as well as the size, and above 1.0 a reserve that small lets the third dot fall past the
  box. App-bar lines nest their text in a parent whose `fontSize` carries the font scale and
  the ratio of the widest app face's ellipsis to the default face's; over-reserving costs a
  little text. Other ellipsized lines keep the defect. Coordinator call; the owner may
  overturn it. **[recorded]**

- **2026-11-07 · Library rows above the default text size (§12.6, #301)** — Amends the
  2026-11-02 #192 entry's one-line rule for Library rows. Above the default scale the title
  holds at most three lines and the facts two, then ellipsize, and the badges move from
  beside the text to under it. Android breaks a word only when it is wider than the line;
  at 360 dp and 2.0 the badges left too little room for ordinary long words, and moving them
  gives the title 236 dp. A single word wider than that still breaks inside itself. At 1.0
  the row is unchanged. Coordinator call; the owner may overturn it. **[recorded]**

- **2026-11-07 · Row ellipses and the preset editor's Name and Notes fields (§12.6, #317)** —
  `RowText` and Library rows use the #303 reserve. It applies per view paint, so multi-line
  titles need it too. The preset editor's Name and Notes fields wrap instead of scrolling,
  because a glyph cut at the field's edge reads as a stray mark. `.editrow .v` doesn't forbid
  wrapping. Return leaves the field and a pasted newline becomes a space. Coordinator call;
  the owner may overturn it. **[recorded]**

- **2026-11-07 · Speed and key run on key buses (§7.6, #138)** — One stretch instance per
  semitone in use, doing rate and key for its stems. A song that has not left 1.0× and 0 st
  gets a plain mix; one returned there mid-play keeps its buses until the next seek or stop,
  then gets the plain mix. At 0.2 s block and 6× overlap by default; more than four member
  buses put every bus on `presetDefault`, moving up at once as a fresh prime and back down only at the next seek or
  re-prime. Only buses with member stems count, and drained empties retire and free on the
  app thread. Priming runs on the app thread: a seek or play starts once every bus is primed,
  sample-aligned; a mid-play engage switches at a predicted sample and re-primes on a miss.
  Instances are configured on the app thread when the song first leaves 1.0× and 0 st and
  reach the callback through `RtPublisher`; a song at 1.0× and 0 st builds none.
  **[recorded — coordinator ruling]**
- **2026-11-07 · Stretch latency stays inside the song-frame mapping (§4.2.2, #138)** — It is
  compensated there rather than reported with output latency, so click and stems land
  together with no new reported number. A coordinator call the owner may overturn.
  **[recorded — coordinator ruling]**
- **2026-11-07 · Key at the ABI (§7.6, #138)** — `int32_t` semitones, refused outside −6 to +6;
  the TS binding rounds on the way in and the database is unchanged. `current_bpm` stays the
  song's tempo at any speed. Unloading a track resets its key to 0, so a key carries to the next
  stem in that slot only when the command queue was full at the unload. **[recorded — coordinator ruling]**
- **2026-11-07 · Retime speed (§7.7, #299)** — Retime plays at 0.75×, or at the song's
  current speed when that is already slower, and restores the previous speed on exit.
  **[user]**
- **2026-11-07 · Retime speed, implementation (§7.7, #299)** — Every exit goes through
  `leaveRetime()`. The subtitle shows the speed that plays only once the mixer has it. A
  refused restore stays owed to the next retime in the same song, and is dropped when
  another song opens. **[recorded]**

- **2026-11-07 · Single-song player, round 2 (§6.3, §6.4, §8.9, §12, #297)** — The owner
  accepted every recommendation in the player mockup, now `design/kitbag-song-player.html`.
  A mini-player on Home and Songs (music-note icon, title, artist, click state, play/pause,
  close, progress line); leaving the player keeps the session; Stop sits in the player's
  overflow menu, and Stop in the media notification ends the session the same way. Play on the
  standalone Metronome turns a song's click off and the song keeps playing; CLICK OFF on the
  player card turns it back on, which stops the standalone metronome (the engine has one). Count-in, Click and
  Accent open one shared sheet, apply live and stay with the song, unsaved until "Save for this
  song"; the saved preset belongs to the song, turns the click on when the song opens, and is
  hidden from the Metronome's "All songs" list; without one the click opens off. Count-in shows
  disabled until #298. The click sound is woodblock, not rimshot, which the engine lacks. The
  1.0× key stays visible and disabled with a note until single-song speed exists. A song with no
  grid keeps its card, mutes the chips, draws a flat waveform and offers Re-analyse on failure.
  A-B marks at the playhead, beat-snapped, with draggable handles. Ticks thin to fit the lane,
  falling back to downbeats at a bar stride. After a song closes the standalone metronome stays
  stopped with its settings intact. A row tap opens the player paused.
  **[user]**
  **Resolved 2026-11-20 (#546):** Count-in is live.
  **Resolved 2026-11-20 (#555):** the speed key is live; single-song speed is built.

- **2026-11-07 · Song-grid downbeats at the ABI (§4, §4.2, #300)** — `kb_metronome_set_grid`
  carries the downbeat indices as an array copied during the call, and §4 now states the
  boundary rule as it is. A separate staged call would still pass an array, and per-index
  scalar appends add a begin/add/commit protocol that can fail half-staged.
  **[recorded — coordinator ruling]**
- **2026-11-07 · Song-grid accents (§4.3, #300)** — Under a grid only each song bar's first
  beat is accented; the standalone accent row and its mutes are ignored. With no downbeats
  there is no bar accent. **[user]**
- **2026-11-07 · Leaving retime with unsaved work (§7.7, #334)** — With at least one tap or
  a shift, Close and Back ask "Leave without saving?" (Keep tapping / Leave), the reset
  confirm's dialog; with neither they leave at once. Mockup:
  `docs/research/mockups/stems-retime-unsaved.html`. **[user]**
- **2026-11-07 · Leave-retime copy beyond the mockup (§7.7, #334)** — The mockup draws only
  "Your 5 taps …". One tap reads "Your 1 tap for this song is dropped."; a shift alone
  "Your offset for this song is dropped."; both "Your 2 taps and offset for this song are
  dropped.", each followed by "The lyrics keep their current timing." The owner may
  overturn the wording. Leave pressed while a save runs does nothing visible; if that save
  then succeeds, the user leaves with the work saved. **[recorded — lane call]**
- **2026-11-07 · Unsupported audio formats (§6.2, #308)** — No new decoders. The picker is
  narrowed to the supported MIME types and import refuses any other format with a message naming
  it, because an unsupported file fails with the same code as a corrupt one. The refusal copy is
  `Can’t import “<name>”: <FORMAT> isn’t supported. Use <families>.` **[user]** The lists’
  single owner is `SupportedAudio.kt`, passed to JS as library constants. **[recorded —
  coordinator ruling]** Import decides by the name’s extension when it is a supported or a known
  unsupported audio extension, and by the MIME type otherwise, so a dot in a title is not read as
  a format. **[recorded — lane call]** Import also reads the file’s first bytes, once the
  importing indicator shows, and refuses an MP4 (`ftyp` box), Ogg (`OggS`) or ADTS AAC header as
  M4A, OGG or AAC. A known unsupported extension still names the format (`.opus` stays OPUS,
  `.m4b` stays M4B); the header overrides only a supported or missing extension and the MIME type,
  so an extensionless M4A labelled `audio/mpeg` or one renamed `.mp3` is refused as M4A. A file
  that cannot be opened for the check is left to the copy, which reports the error.
  **[recorded — coordinator ruling 2026-11-19, #308]** The copy names each family once, as “Use
  WAV, MP3, FLAC or AIFF”: AIF and AIFC are AIFF, RF64 is WAV, and W64 is accepted at import but
  not named. **[recorded — lane call]** Facts behind these: 5 s ffmpeg tones in WAV, MP3, FLAC,
  AIFF, AIFC, W64 and RF64 each return `KB_OK` from `kb_player_load` and `kb_analyze_song`, and
  AAC `.m4a` returns `KB_ERROR_INVALID_ARGUMENT`. Android’s MIME table labels `.m4a` as
  `audio/mpeg`, so the picker still offers M4A files; W64 and RF64 have no Android MIME type, so
  it does not offer them.

- **2026-11-08 · Standalone metronome across a restart (§5.4, #333)** — A kill with a song or
  setlist step loaded relaunches into the standalone settings from before the song, so the
  settings carried across a restart are the ones made with no song loaded.
  **[recorded — coordinator ruling, owner may overturn]** The saved standalone state stays out
  of the backup, which carries what core-db owns today; adding it is a follow-up for the owner.
  **[recorded — lane call, owner may overturn]**
  **Resolved 2026-11-18 (#394):** the standalone settings are backed up.

- **2026-11-19 · The mini-player song's row opens it still playing (§6.3, #297)** — Tapping the
  Songs row of the song the mini-player is showing opens the player attached to that song as it
  is, still playing if it was. Any other row tap opens the player paused. This refines the
  2026-11-07 "row tap opens paused" entries, which now apply to every row but that one, and
  confirms the 2026-11-11 attach entry above. **[user]**

- **2026-11-19 · Data folder (§12.5, D11, #170)** — The Settings row is named **Data folder**,
  and its value is the volume's free space ("Internal storage · 41.2 GB free"). During a move
  each song plays from its old copy until the new copy is verified and the folder switches. Old
  copies are deleted all at once at the end, not file by file. Import stays allowed during a
  move. When the SD card is missing and the user chooses "Use internal storage", the card's songs
  stay listed as unavailable, and a move to internal storage is offered when the card returns.
  The database stays private to the app, and there is no system folder picker (SAF). This
  replaces the SAF part of the 2026-09-26 ruling (5): SQLite can't live on a SAF document, so
  the database stays private and only media moves, to app-owned folders that need no SAF.
  Design: `design/kitbag-data-folder.html`. **[user]**

- **2026-11-19 · Data folder move details (D11, #170)** — The data folder is Kitbag's own
  folder on internal storage or on a portable SD card. The primary external app folder is not
  offered, because it is the same physical storage as internal. Songs on a mounted card play from
  the card until the user accepts the offered move. A move interrupted by the app being killed
  before the switch waits on the Home banner for Resume or Undo and does not restart on its own.
  Cancel is offered only before the switch. Old copies are deleted only once no player or export
  is still reading them. **[recorded — lane call, owner may overturn]**

- **2026-11-19 · Meter override over detected bars (§6.2, #332)** — A bar one alone shifts the
  detected bar pattern so bar one lands on the chosen beat, keeping each bar's own meter, so a
  stem set's meter map stays a map. A meter alone makes the whole song that meter, counted from
  the detected bar one, which skips a leading pickup bar shorter than a full bar. The detected
  meter is the most common bar length, not the first, so a pickup cannot set it.
  **[recorded — lane call, owner may overturn]**

- **2026-11-19 · Custom click sounds (§5.3, #174)** — Owner ruling 2026-11-07: custom sound
  import only; the six built-in sounds stay. **[user]** Recommendations taken while the owner is
  away, recorded in SPEC §5.3 and drawn in
  `docs/research/mockups/kitbag-metronome-custom-sound.html`: two slots as engine ids 6 and 7;
  song-import formats, up to 2 s from the first audible sample; mono, 48 kHz, peak-matched,
  prepared by the core; file-name naming, renamable; Replace keeps the slot, Remove resets users
  to Tick; prepared WAV in app-private storage, not the Data folder, because a removable card
  must not take the click away; a Click sounds backup category keyed by slot; restore resets a
  reference to Tick unless the same sound (by UUID) is in that slot. Song import's list includes
  AIFF, so the copy reads “WAV, MP3, FLAC or AIFF”. **[REC TAKEN, owner may overturn]**
  Prepare also trims trailing silence before the 2 s check, so a 1 s hit with a long quiet tail
  is kept as about 1 s; “silence” is an absolute -60 dBFS, so a source whose noise floor sits above
  that keeps its noise and may be refused as too long; the kept sound ends with a 5 ms linear
  fade so the cut never clicks. **[REC TAKEN, owner may overturn]**
  While the metronome follows the mixer (song and stem players), a custom id plays Tick, the
  same coercion as the count-in; the standalone metronome, setlists and song presets keep
  custom sounds. **[REC TAKEN, owner may overturn]**
  Storage and restore (slice 3): a `click_sounds` row holds slot, UUID, name and the
  prepared file's name; the file name is fresh on every write, so a restore never overwrites a
  file the engine may be reading, and the UUID alone says whether two sounds are the same. After a
  restore, a restored song keeps a custom sound only if the backup's sound for that slot is the
  one now in it; a song already on the device keeps it only if its slot still holds the sound it
  held before. Every other reference becomes Tick. The standalone metronome's saved sounds
  follow the same rule. A shared setlist carries no click sounds, so its songs' custom sounds
  arrive as Tick. **[recorded — lane call, owner may overturn]**
  Sheets (slice 4), where the mockup draws nothing: a stored sound the engine will not load
  shows as a dimmed, untappable tile under an amber card saying it plays as Tick, and every
  label for a role on it reads Tick; its options still offer Rename, Replace and Remove.
  Replace takes the new file's name. Remove of a sound no metronome role uses reads “Every
  saved song that uses it goes back to Tick.” Remove from the song editor also puts the edited
  song's roles back to Tick. Import from the Practice sheet keeps the sheet open, as drawn; a
  tile tap picks and closes, as a built-in does. Not-enough-space and other failures reuse song
  import's wording. Click sound files no row names, and leftover partial files, are deleted once
  at app start, after the stored sounds load. Import, Replace, Rename, Remove, the sweep and a
  restore's apply take turns, so none of them sees another half done.
  **[REC TAKEN, owner may overturn]**

- **2026-11-19 · Grid grouping and click rate (#383, §4.3)** — (1) A bar whose
  length differs from the grouping's sum keeps only its downbeat accent. (2) At
  x1/2 with a grouping, the every-other-beat count restarts at each group's
  first beat (3+2+2 clicks positions 0, 2, 3, 5; 2+2+3 clicks 0, 2, 4, 6);
  without one it restarts at each downbeat. (3) At x1/2, subdivisions divide the
  span from one click to the next. (4) `set_grid` and `clear_grid` reset the
  grouping to none and the rate to x1; the caller sends both again after each
  `set_grid`. (5) A count-in stays plain under any grouping or rate. Rationale:
  every group start keeps its click, no silent hole at x1/2, and a new grid
  never inherits another song's grouping. **[REC TAKEN, owner may overturn]**

- **2026-11-02 · Practice history (#286, §12.5)** — Owner picks: a flat list,
  newest first, with Day, Week and Month grouping and a graph that follows it;
  session detail as a timeline in play order with Repeat this session, which
  loads the setup and never starts playback; swipe to delete with Undo, its
  direction a Settings choice for this list only, with ⋮ and long-press kept;
  entry from Settings → Data → Practice and an optional Home tile. Repeat
  applies each song's first stretch and the logged count-in, writes nothing to
  the library, and plays a deleted setlist as free play; free play ends when a
  song is loaded. **[owner, 2026-11-02]**
- **2026-11-20 · Practice history menu (#286)** — The ⋮ and long-press menu is
  the app's bottom actions sheet, not the pop-up the design draws, so every list
  menu works the same way. **[REC TAKEN, owner may overturn]**
- **2026-11-20 · Waveform drawn as SVG paths until Skia lands (§13.8, #547)** — Interim:
  the shared `Waveform` draws each bar layer as one react-native-svg path, not one View per
  bar, so the playing players stop taking 4–7 s per accessibility read. Skia was then
  the §13.8 target; it was not added because this run took no new dependency. **[coordinator, 2026-11-20]** Superseded by the 2026-11-21 SVG entry.
- **2026-11-20 · Song queue (#574, SPEC §7.9, D17)** — Owner decisions on the
  queue mockup, all recommendations taken: (1) one queue shared by single songs
  and stem songs; (2) a Queue key on the mini-player, a Queue icon on the stem
  player and a Queue icon with a count on the Stem songs list; (3) "Next from:
  <setlist>" only for a setlist started in this listening session, ended by
  starting a song from a list and replaced by starting another setlist, queued
  songs kept either way, "Clear queue" for queued songs and "Leave setlist" for
  the setlist part, and playback stopping at the end with no autoplay; (4)
  Repeat as a labelled chip cycling Repeat off, Repeat all, Repeat one, where Repeat
  all loops the queue and the setlist and an active A-B loop wins over Repeat
  one; (5) Previous and Next beside the Up next row, Previous restarting a stem
  song past 3 s and always going back an entry on the Metronome. Rationale: the
  owner's review found the queue hard to find, addable only at the front,
  stopping when the user left the player, and showing a setlist nobody started
  in this session. The mockup binds as `design/kitbag-queue.html`. Further
  owner rulings the same day: the single-song player gets the same Up next row
  with Previous, Next and the Repeat chip, built from the stem player's parts
  with no separate mockup (SPEC §6.3); and Repeat all also wraps a Metronome
  setlist's Next from the last song to the first (§5.4).
  **[owner, 2026-11-20]**

- **2026-11-20 · Queue definitions (#574, SPEC §5.4, §7.9)** — (a) A setlist is
  started in this listening session when the user loads one of its entries,
  metronome or stem song, during this app run; one pinned in an earlier run is
  not started until then. (b) "Leave setlist" means one thing on the Metronome
  and in the queue sheet: it ends the setlist context and unpins the setlist.
  (c) Under Repeat all, a setlist whose last entry is a metronome song stops
  before it and does not wrap. Rationale: the owner's decisions left these
  three undefined; each follows the no-autoplay rule and keeps one meaning per
  term. **[recorded]**

- **2026-11-20 · One grid icon on Stem songs rows (§7, §12, #576)** — A Stem songs row
  drops its STEMS ×N and GRID pills for one small grid icon with no text, shown only
  when the song has a beat grid and its files are in place. The stem count is no longer
  shown on the row. TalkBack reads "Beat grid ready" or "No beat grid found" in the
  row's label and no longer reads the stem count. Rationale: the two stacked pills
  took a column on every row and looked heavy. `design/kitbag-library.html` variant B
  draws the icon. **[owner, 2026-11-20]**

- **2026-11-21 · Stand-out beat as bar one (§4.3, #435)** — The downbeat tracker
  keeps QM-DSP's `DownBeat` phase pick, then moves bar one one beat earlier
  when QM's pick and the position before it form a pair of the two highest
  mean spectral changes, the pair is tighter than its clearance over the third
  position, and that clearance exceeds the one-sided 97.5% Student's t bound
  (degrees of freedom from the fewer-counted position; 1.96 at large counts).
  Rationale: a beat that differs from its bar raises the change into and out
  of it equally, so QM's maximum fell on that beat or the next by noise. The
  earlier rule (#433) compared only against the beat after the winner and
  moved a beat-4 approach note to bar one. A beat-4 pickup that changes more
  than half as much as the downbeat still reads as a stand-out beat and moves
  bar one onto beat 4. 97.5% rather than 95%: at 95% Glorious bass (1.87
  standard errors) would move with no ground truth. No bar one moved on the 42
  local real stems, so the benefit is shown on synthetic tones only;
  `KB_BEAT_ANALYSIS_VERSION` goes to 6 because the returned downbeats can
  change. `DownbeatTracker::qm_downbeats()` keeps QM's own pick for the
  equivalence check. **[recorded]**

- **2026-11-21 · Calibration tap area on short screens (§12.5.1, #190)** — When
  Calibrate latency does not fit and its lower part scrolls, only the area above
  the scroll region (route row, tap count, prompt) takes calibration taps; the
  scatter, result and actions scroll and do not count taps. When the screen fits,
  taps below the prompt still count. Whether they count is fixed when a run's first
  tap lands and stays so until Start over or the run ends. Rationale: §12.5.1 says
  "anywhere on screen", but a tap counts on touch-down, so a scroll gesture on a
  tappable area would add a tap. **[recorded]**

- **2026-11-21 · Playhead surfaces drawn with animated SVG, not Skia (§13.8, #547)** —
  Supersedes the 2026-11-20 interim. The player progress surfaces (the waveform's
  played gradient edge, the slider fill and thumb, the mini-player line, the section card
  progress) draw with react-native-svg elements whose props Reanimated animates on
  the UI thread, so no View transform or layout changes per frame. Rationale: such a
  change sends a subtree accessibility event about every 100 ms while a song plays,
  which makes every accessibility read refetch the screen. Skia was built and
  measured (PR #606) on the same emulator and not taken. Dump ms while playing and
  UI-thread CPU: stem player SVG 3.0 s at about 29% against Skia 9.6 s at 92–95%;
  song player 3.0 against 3.1 s; Songs with the mini-player 2.1 against 3.3 s;
  paused 2.0 s for both. Accessibility content-change events per 10 s: 0–11 for
  both, against 56–98 on the old View transforms. Skia added about 30 MB to the
  release APK and needs a from-source build for F-Droid. Skia was the owner's first
  call, and the switch to SVG is the owner's call on these numbers
  **[owner, 2026-11-21]**. Each frame still costs a UI-thread Fabric commit plus an
  SvgView bitmap redraw. The remaining gap of about 1 s, playing against paused, is
  not isolated. Measured while playing: one single-node spoken-position event a
  second from the scrubber while any accessibility service is on, and about 20–29%
  UI-thread CPU. The hypothesis is that these two account for it.

- **2026-11-21 · Loop key icon (§6.3, #610)** — The song player's loop key shows the loop icon the stem player uses, not `design/kitbag-song-player.html`'s "A|B" text. **[owner, 2026-11-21]**

- **2026-11-26 · Up next row with nothing up next (§6.3, §7.9, #613)** — With nothing up next the players' Up next row keeps only Previous and the Repeat chip: no "Up next" label, no "Nothing queued", no "Playback stops" caption. Both rows hold one minimum height, the three text lines at the design's 1.6 line height (59.2 dp), so the dock does not move at the default font size. At large font scales the text row takes two lines, so there the dock height changes when the queue fills or empties. A started setlist's next entry or a song Repeat all brings back still shows the row; Repeat one with nothing else up next shows the bare row. The song player gains the stem player's Queue icon before ⋮, since the row was its only way into the queue. Drawn in `docs/research/mockups/613-up-next-states.html`, option A. **[owner, 2026-11-26]**
- **2026-11-26 · Up next row with a metronome entry next (§6.3, §7.9, #632)** — When a started setlist's next entry is a metronome preset, the players' Up next row puts the Repeat chip and Open on a second line at every font size, the line the row already used at large font scales. Line one keeps Previous and the text, about 270 dp wide at 360 dp, so the entry name and "‹setlist› · n of m · metronome" stay readable; the row is 40 dp taller only while that entry is next. A song entry keeps its one line. Supersedes `kitbag-queue.html` §g's Open in place of Next on the text line; §g's "Metronome · 72 BPM" second line stays unbuilt. Drawn in `docs/research/mockups/632-up-next-metronome-entry.html`. **[recorded — owner away, recommendation taken; owner may overturn]**
- **2026-11-26 · More tools lists hidden tools; Tools only turns tools on and off (§9.3,
  §12.4, #617)** — Supersedes "More tools opens Tools" (2026-11-01). Home keeps one
  "More tools · N tools" row, which opens a sheet of the tools that are on but hidden in
  Arrange; a row there opens its tool and has no "Show on Home" action. The row is gone
  when N is 0. Home tiles are chosen only with Edit on Home; Settings → Tools turns a tool
  off everywhere. Practice history starts hidden and has no switch, so a fresh install
  lists it under More tools. A tool that is off is in neither place, and no tool is listed
  twice. Option B of `docs/research/mockups/617-more-tools.html`; option A, inline rows,
  is rejected. **[owner, 2026-11-26]**
  **Amended 2026-11-27 (#722):** the sheet also lists tools to download, and a row there
  opens the tool's page (`design/kitbag-tools.html`).

- **2026-11-26 · Viewing a song while another plays (§6.3, §7.9, #616)** — While another song holds the listening session, a Songs or Stem songs row tap of any other song opens its player in a view state: nothing loads, the playing song plays on under its docked mini-player, and Play switches. With no session the tap opens the song as before, so nothing is disabled for a plain open (recommendation taken 2026-11-26, after device flows showed the edit rows disabled). The setlist context now ends on Play of a viewed song that is not in the setlist, not on a list tap; viewing never ends it and queued songs do not. Supersedes the list-start rule of the 2026-11-20 song queue entry and `design/kitbag-queue.html` §f. Drawn in `docs/research/mockups/616-view-states.html`. **[owner, 2026-11-26]**

- **2026-11-26 · Play along design approved (§8, §12, #618)** — The owner approved the redrawn `design/kitbag-playalong.html`; §8.3–§8.10 state the rules.
  (1) Leaving Play along while locked keeps the click following, with the docked mini-player: switching apps to skip a song would otherwise drop the lock.
  (2) The click sound is in the overflow menu, as on the metronome, which has no sound chip on its screen.
  (3) Previous, Play/Pause and Next only: the A-B loop is Kitbag's, and the other app owns its repeat.
  (4) The drift strip's own stops on ±50 ms: the tuner's stops would put green at about ±3 ms on that scale.
  (5) The phase step size is in the Phase sheet only: the on-screen row did not fit at 340 dp.
  (6) Save for this song is in the overflow menu.
  (7) Tap tempo is a Tap key in the Tempo sheet once a BPM is known, so the pad stays for aligning taps.
  (8) The source chip moves to its own line above font 1.0: the bar cannot hold the title, the chip and ⋮ at 2.0.
  (9) When drifting, the meter moves to the top of the scroll and the pad keeps its pinned slot: a pinned meter above the pad does not fit at 360 × 480.
  (10) Podcast and audiobook rows use a new icon key, `spokenAudio`.
  (11) With no song to follow, the click has its own play/stop key: denial degrades to a metronome, and a metronome has to start somehow.
  (12) Kitbag is never a source.
  (13) A bounce from Settings without the grant shows the still-off state.
  **[owner, 2026-11-26]**
- **2026-11-26 · Play along away state (§8.9, #618)** — The Play along mini-player has a close that ends following, as the song mini-player's close ends the song, and the notification while away offers the other app's play/pause and Stop, with no tempo − or +. **[REC taken, owner may overturn]**
- **2026-11-27 · A song preset without a tempo (§8.8, §11.2, #671)** — `song_presets.bpm` is nullable (schema v31), so Play along's Save for this song stores its click settings without a tempo. The preset editor keeps the tempo empty on save unless the tempo is changed. The editor and All Songs show such a preset's tempo as "Tempo from the song". Backups move to version 5, so an older build refuses a file that may hold such a preset with its existing unsupported-version message; version 4 files still restore. **[coordinator, 2026-11-27]**
- **2026-11-27 · Play along phase at playback speed (§8.6, D5, D6, #667)** — The phase offset is wall-clock ms, the same unit as the route latency, so the D6 total adds the two directly. Its ±half-beat limit is taken at the heard tempo (lock BPM × the other app's playback speed) and the offset is re-clamped when the speed changes. **[recorded — coordinator ruling]**
- **2026-11-27 · Play along offer meter from a song preset (§8.6, #663)** — The offer names a song preset's meter only when it has 3 or 4 beats per bar, the meters the grid's downbeats can be re-derived for; those bars count from the detected bar one, so a pickup stays unaccented. With any other preset meter, or no preset, a library lock keeps the detected meter for both the click pattern and the downbeats. The offer waits for the preset read so the card does not change after it shows. **[recorded — lane call, owner may overturn]**
- **2026-11-27 · GetSongBPM key storage (§8.5, D7, #689)** — The key is a database setting, left out of Kitbag's backup file; Android Auto Backup still carries it with the database, and the web build, a dev target, keeps it in plain localStorage. Settings shows only whether a key is saved, never any of its characters, and the key is never logged. **[recorded — coordinator ruling]**
- **2026-11-27 · Native libraries are stored compressed (#657, #692)** — The release APK stores its native libraries compressed (`expo.useLegacyPackaging=true`), reversing the 2026-11-02 #49 entry. A smaller download is one of the three meanings of "lightweight" in #657; the cost is a larger installed size, since Android extracts the libraries at install. The before and after download sizes are in #692. **[owner, 2026-11-27]**
- **2026-11-27 · Manual tempo grid (§6.3, §7.7, #715)** — A song or stem song with no grid, or a wrong one, gets a tempo by hand, as drawn in `docs/research/mockups/715-manual-tempo-grid.html`. The range is 30–300 BPM, the constant-tempo bounds; a typed tempo is a whole BPM, a tapped one has one decimal, and step 2's stepper moves by 0.1. Re-analysis asks first and keeps the manual tempo in use; a grid it finds is offered, and a failure changes nothing. On an analysed song the entry is the player's Player sheet only, because bar 1 needs the playhead. The label is "manual tempo". Stem songs get it only when they have no grid until #384 lands. **[owner, 2026-11-27]**
- **2026-11-27 · Manual tempo storage (§11.2, #715)** — The manual tempo is its own columns (schema v32), not a grid written into the beat-grid column, so analysis never overwrites it and the analysed grid stays for Undo and "Use analysed tempo". Backups carry it as optional fields without a format version bump: an older build ignores them and still restores the file, without the manual tempo, where a bump (the #671 route) would make it refuse the whole file. Saving a manual tempo clears the song's meter override, since step 2 has just set the meter and bar 1, and Undo restores it; the alternative is to leave the override untouched. **[recorded — lane call, owner may overturn]**
- **2026-11-27 · Tools can be downloaded (§9.1–§9.3, §9.5, §12, §13.1, §13.4, §13.6, D18, #657, #722)** — First-party tools ship as signed JavaScript bundles on the GitHub build and compiled in on the F-Droid build; SPEC now says so, replacing "tools are a fixed compile-time set" and the Tools screen without sizes or installs. (1) The Metronome stays core because setlists, presets and the playback card are built on it. (2) Today's tools and every #656 feature are downloadable, so a feature no longer costs every user its download size, the "lightweight" of #657. (3) The F-Droid build compiles every tool in with no download code: a build flavour without the problem is the Inclusion Policy's own remedy, where opt-in downloads would need a consent screen and a ruling on bytecode. (4) The update check runs only on opening Settings → Tools with downloads on, since a silent check may count as the Tracking anti-feature. (5) The bridge release window is 180 days after the last conversion: every merge publishes, users skip releases, and the bundled copies are what spare them a download. (6) Remove keeps data, because moving code must never change owner data. `compiledTools.ts` is the one generator §9.2 allows: the compiled-in list has to follow the tool packages, and a hand list drifts. Tool stores go through core-state's `createToolStore` so `create()` stays in one package. `*.key.enc` joins `*.key` in `.gitignore` for the offline keys. Design: `docs/research/plugin-delivery-design.md`, `design/kitbag-tools.html` (#716). **[owner, 2026-11-27]** The contract's `homeTile` is optional, since a metronome extra has none, and a tool may declare `requires` so Install can add the tools it needs (the design's 3c); converted tools require none. **[recorded — lane call, 2026-11-27; the owner may overturn it]**
- **2026-11-28 · Backups keep format version 5 for Rig and Appearance and Home (§5.5, §12.5, #718)** — The two categories join version 5 with no version bump. A version 5 reader refuses a file that lists a category it does not know instead of dropping its records, so no build half-restores one. From #718 on, a version 5 file with an unknown category reads as made by a newer Kitbag; v0.119 and earlier say the file is damaged, a known cost. A top-level `toolData` is reserved for the tool-data work (#716). **[recorded — lane call, agreed with the tool-data lane]**
- **2026-11-28 · Listening UI and the ToolHost assembly point (§9.1, §9.2, §13.1, #734)** — The listening UI the core and tools share (library lists, song and stem mini-player, queue sheet, up-next row, mixer frame hook) lives in `app-shell/src/listening` behind a ToolHost `listening` slice; compiled-in tools get the host through `register(host)`. The host is assembled in `src/compiledTools.ts`, outside `src/app` because every file there becomes an expo-router route, and one app-shell context carries what `register()` returns. `HOME_TOOLS` is built from `src/toolManifests.ts`, which imports only each tool's data-only manifest, so its readers load no tool UI. `host.metronome` still gives downloadable tools `countInLabel` and `polyRatioLabel`. Why: tool screens that stay in their bundles use the moved files, and the host is the one route a bundle also has. Rejected: a core UI package tools import directly (changes §13.1, adds an unversioned surface); React Native UI in core-state (breaks §13.4, and core-state may not import core-design); assembling the host in any other app-shell module (it would import tools). **[recorded — coordinator, 2026-11-28]**
- **2026-11-28 · Play along's name lives in its manifest (§9.2, #734)** — `PLAY_ALONG_NAME` is the Play along manifest's `name`, not a core-state constant; core reads it through `HOME_TOOLS`. Why: downloaded tools are listed from their manifests, so a tool's display name belongs to the tool. This reverses #734's earlier move of the name into core-state. **[recorded — coordinator, 2026-11-28]**
- **2026-11-30 · `host.metronome` gains `useCustomSoundViews` (§9.2, #734)** — `host.metronome` gives tools `countInLabel`, `polyRatioLabel` and `useCustomSoundViews`, and the practice timeline reads all three through it; `HOST_API` goes to 1.2. This extends the 2026-11-28 assembly-point entry, which gave only the two labels. Why: the practice history screens move to a bundle and need the custom sound names, and the host is the one route a bundle has. **[recorded — coordinator, 2026-11-30]**
- **2026-12-02 · `host.tone`, `host.tuner` and `host.a4`, host API 1.3 (§9.1, §13.3, §13.7, #825, #844)** — `ToolHost` gains `tone` (the nine tone commands as async TurboModule calls, `reads.sounding` and `reads.field` as worklets, the worklet `writeDetune`, and the engine's voice, voicing, timbre and bound constants) and `tuner` (async `start`, `stop`, `setChromatic` and `setTargetNote`, plus worklet reads of cents, measured and target note and can-hear) and `a4` (the shared A4 from core-state: `getHz`, the `useHz` hook, `setHz`, and its range); `HOST_API` goes to 1.3, and 1.0 to 1.2 tools still load. `core-plugin-api` owns the key tonics per mode (fewest accidentals: major C D♭ D E♭ E F F♯ G A♭ A B♭ B, minor C C♯ D E♭ E F F♯ G G♯ A B♭ B), per-key spelling and `SEMITONES_PER_OCTAVE`; the stem player's key spelling reads the same table. Why: the Drone and the pitch trainers are tools, and a downloadable tool reaches the engine and shared theory only through `core-plugin-api` and the host. Realtime values stay worklet reads (§13.3); constants come from the generated engine header, named in the contract, never retyped (§13.7). **[recorded — lane call, #825]**
- **2026-12-02 · Tool tuner commands and the Tuner screen are not coordinated (§9.1, #825)** — `host.tuner` sends its commands through its own queue, apart from the Tuner screen's store, and `start` asks for the microphone through the Tuner store's permission source; this is safe because only one of them is on screen at a time. **[recorded — lane call, #825]**
- **2026-12-03 · Crash-loop breaker (§9.5, #730)** — A downloaded tool stops working for one session, never for good. Two consecutive deaths while loading (the app died with the tool's loading mark on disk) stop it for the start that finds the second, and native refuses to load it; the start after that tries it again. A crash while loading, at evaluate or `register()`, stops it for the session at once, because the failed load is kept for the session and a second open cannot crash again. A crash while rendering that kills the app counts as a death while loading, because the loading mark is ended only after the first commit. Restarting Kitbag, switching the tool back on, installing a new build or a breaker reset clears the stop. After a crash while loading, the failed load is kept for the session, so the tool loads again only after Kitbag restarts: switching it back on clears the stop, but opening it still goes Home until then. Why: one death can be an unrelated kill, and a stop that lasts beyond a restart would need a way back that the owner has not drawn. Replaces the design doc's "two strikes disable the tool". **[recorded — coordinator ruling]**
- **2026-12-03 · The BPM card says the tempo can be typed (§8.5, §12, #870)** — Play along's BPM card drops "· tap to change" from its source line and shows "Tap to type a tempo" with the edit glyph on its own line under it, in every state; with no tempo, "Tap the pad or the number to set it" stays above it. The card's accessibility hint becomes "Opens the tempo sheet to type, tap, halve or double it". Why: "tap to change" read as tap tempo and hid the sheet's keypad. Drawn in `docs/research/mockups/870-bpm-card.html`, which supersedes the BPM card's source line in `kitbag-playalong.html` and `kitbag-playalong-tap-lock.html`; the alternative wordings and the inline placement are rejected. At font 2.0 the no-tempo card still scrolls (#871). **[owner, 2026-12-03]**
- **2026-12-03 · Caught render errors (§9.5, #730)** — A render error the tool route's error boundary catches does not kill the app, so it is not a death while loading: it ends the loading mark, shows "<Tool> stopped working", and stops the tool for the session once that screen is left, as a crash while loading does. The stop waits for the screen to go because the route's gate sends a stopped tool Home while it is focused, which would hide the screen. Why: it matches a crash while loading and needs no render-strike path, which #858 removed. **[recorded — coordinator recommendation]**
- **2026-12-03 · `host.data` and persisted tool stores, host API 1.4 (§9.1, §13.4, §13.7, #853)** — `ToolHost` gains `data` (`get`, `set` and `remove` of JSON values under keys the tool chooses, scoped to the tool's id in `tool_data`), and `host.store.createToolStore(initial, { persist: { key } })` returns a store with `hydrated` that reads the saved value at start and saves changes after it; without `persist` the store stays in memory as before. `Json`, `ToolData`, `PersistedToolStore` and the store options live in `core-plugin-api`. Each compiled-in tool gets its own host, built once per id, and a downloaded tool gets the same through its route. `HOST_API` goes to 1.4, and 1.0 to 1.3 tools still load. 1.4 also covers the `@kitbag/core-theory` host module (#903, #844, #855), so a tool that imports it declares host API 1.4. The Drone saves root, voicing, timbre, level and fine tune; whether it is playing is not saved. Why: tool settings reset on every launch, and a downloadable tool reaches storage only through the host. **[recorded — lane call, #853]**
- **2026-12-03 · One shared tone instrument, host API 1.5 (§9.1, §13.7, #912)** — `host.tone` gains `instrument` (`use`, `get`, `set` and `audition`) and `constants.instruments` (Piano, Pad, Guitar, Strings, Sine, names from the engine's timbre list), and `ToolDrone` gains `useVoicing`; `HOST_API` goes to 1.5 and 1.0 to 1.4 tools still load. The instrument is one value in core-state, pushed to both tone voices, so the Drone, the Intonation trainer and the Ear trainer read and write the same one. `tone.setTimbre` now sets that shared value whatever the voice, mapping a retired timbre as the design's migration does (Sine to Sine, Soft and Organ to Pad, Reed to Strings). It ignores its voice argument: a 1.0 to 1.4 tool that passes a bad voice changes the shared instrument and gets that change's result, where it used to get `KB_ERROR_INVALID_ARGUMENT`. `ToolDrone.useVoicing` is optional, so a consumer falls back to `useSummary` when a 1.4 or older drone provides none. Piano, Guitar and Strings load their recordings the first time they become the instrument, Piano at startup; a failed load keeps the engine's placeholder. The pick is saved in preferences and survives a restart. The Drone no longer saves a timbre of its own: one saved by 1.4's Drone store becomes the shared instrument once, through the engine's successor table, and is then dropped from its settings. Why: `design/kitbag-instrument-picker.html`'s build note makes the instrument one engine-wide setting that no tool copies. **[recorded — lane call, #912]**
- **2026-12-04 · #734 close-out: Settings rows and test imports (§9.1, §13.1, #734)** — No compiled-in tool owns a Settings row: the "Notifications" row is the app's own post-notifications permission (playback card, import progress), core per `docs/research/plugin-delivery-design.md` §8.1, and Play along's notification access opens from the tool only. `SettingsSectionContribution` stays an unused placeholder and the host API did not move for it. The GetSongBPM key row stays in core Settings, since §8.3 lists the key as a host domain service. app-shell test files and test helpers may import tool packages (eslint already exempts them); they move with the Songs and Stem songs conversions (§12 items 17-18). core-state tests and test helpers are likewise exempt from `kitbag/no-cross-bundle-import`; four core tests build a real Play along store and are rewritten when Play along converts. The tool-JavaScript split was measured with a source map (§8.2, "Measured (#734, 2026-11-30)": 375,450 of 5,191,864 bytes, 7.2%). **[recorded — coordinator, 2026-12-04]**
