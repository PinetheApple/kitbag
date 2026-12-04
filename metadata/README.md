# F-Droid metadata (#61)

Fastlane-shaped metadata plus a draft build recipe for submitting Kitbag to
F-Droid's main repository (SPEC.md §13.8). Layout mirrors what an fdroiddata
submission needs:

```
metadata/
├── com.kitbag.app.yml      # build recipe (DRAFT — unverified until submitted)
└── en-US/
    ├── title.txt
    ├── short_description.txt
    ├── full_description.txt
    ├── changelogs/<versionCode>.txt
    └── images/             # screenshot list in its README
```

`changelogs/<versionCode>.txt` (versionCode from `scripts/version.sh code`) is
written per release by `scripts/release-notes.sh` from the merged PRs' release-note
blocks. It exists only in the tagged release commit, a bot commit off `main`, never
on `main` itself; F-Droid reads it from the tag it builds and caps it at 500
characters. F-Droid shows `<CurrentVersionCode>.txt`.

To submit, this tree maps into the fdroiddata repository as
`metadata/com.kitbag.app.yml` plus `metadata/en-US/…` — the paths are
identical, so the tree can be copied across verbatim once the recipe's
QUESTION comments are resolved.

## The `fdroid` flavour

The recipe builds the `fdroid` product flavour (`gradle: [fdroid]`). It compiles
every tool in and carries no tool download code; `scripts/check-fdroid-apk.sh`
gates its APK in CI and in `release.yml`. GitHub releases publish only the
`github` APK, the build that downloads tools. Build entries need v0.159.0 or
later: the flavours arrived in v0.156.0, the fdroid JS bundle in v0.159.0.

## Submission plan (SPEC.md §13.8)

The recorded strategy: **submit metadata in draft/RFP form early and read
what the reviewer flags**, before the toolchain depends on any answer. The
research base is `docs/fdroid-expo-research.md` — read its warning banner
first: it separates confirmed policy from structural-analogy inference, and
this tree inherits that split. Nothing in the recipe is confirmed policy
until a reviewer has seen it.

## Proprietary-entangled modules (audited against the actual dependency set)

Grounded in `packages/app-shell/package.json` and `pnpm-lock.yaml`:

- **`expo-dev-client`** — the one removal candidate. It pulls
  `expo-dev-launcher` / `expo-dev-menu` (dev tooling; the launcher's whole
  purpose is talking to Metro/expo start during development). The WAFRN
  precedent uninstalls it in the F-Droid build's `init` step, and the recipe
  here copies that. Removal path: the recipe's
  `pnpm --filter @kitbag/app-shell remove expo-dev-client`. Expected
  side effect, unverified: `expo-updates-interface` (a peer stub arriving via
  the dev-launcher chain, not the proprietary update service) drops out too.
- **No `expo-notifications`** (Expo's push service), **no `expo-updates`**
  (the proprietary update channel), **no Google Play Services / Firebase /
  Crashlytics / Sentry** anywhere in the lockfile.
- **`lightningcss` 1.30.1** (pinned in `pnpm-workspace.yaml`) — build-time
  CSS compiler for NativeWind; never ships. `scandelete: node_modules`
  covers it. This rests on the WAFRN precedent, **not** on a confirmed
  maintainer ruling — see the research doc's §4 and open question 2.
- **Skia is not a dependency.** It was considered for waveform rendering and
  not taken (`docs/decisions.md`, 2026-11-21); the progress surfaces draw with
  `react-native-svg`. Skia would have needed a `srclibs` build-from-source
  step like WAFRN's instead of its prebuilt `.so`.

## Open policy questions (questions, not answers)

1. Does the build server tolerate the committed-`android/` + no-prebuild
   flow unchanged (expected yes — it is the documented RN pattern and the
   WAFRN shape — but unverified for this repo's layout)?
2. Will a maintainer accept `lightningcss` under the build-time-tool
   framing, or flag it? (Research doc §5.2.)
3. What Node/pnpm versions does the build server provide, and do they
   satisfy `.nvmrc` (22) and `packageManager` (pnpm@11.3.0)?
4. Is `AuthorEmail`/`WebSite` required, and what should they be?
5. Do the anti-feature flags need declaring for anything in the current
   dependency set? Nothing known applies, but that is an assertion to test
   at review, not a fact.
