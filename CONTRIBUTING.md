# Contributing to Kitbag

**[SPEC.md](SPEC.md) is the source of truth.** §15 holds the current status and
what to work on; §2 is the 2026-07-17 audit behind the honesty rules.

## Ground rules

- **One tool = one package.** Each tool lives in its own `tool-*` package. The
  shell lists the tools in `app-shell/src/home/registry.ts`, shaped after the
  `ToolPlugin` contract in `core-plugin-api` (SPEC.md §9).
- **The audio callback is sacred.** No allocation, no locks, no logging, no
  syscalls on the realtime thread. Commands in via lock-free rings, data out via
  polled reads (SPEC.md §4.5).
- **Never stream 60fps values through the reactive graph.** The beat sweep and
  tuner needle don't touch `useState` — they're Reanimated worklets reading the
  JSI HostObject on the UI thread. Not an optimisation; it's why the architecture
  holds (SPEC.md §13.3).
- **One definition per cross-boundary constant.** Sound names, `kMaxTracks`, the
  accent enum, result codes, latency bounds. Generate from the header or expose
  through the TurboModule — never retype. An invented sound list mislabelled every
  sound from index 2 up and reached a design file (SPEC.md §13.7).
- **Experience rules are acceptance criteria.** SPEC.md §12.6 — ≥48dp targets,
  <400ms feedback, no dead ends, every gesture has a visible twin, empty states as
  CTAs, no colour-only feedback. Every screen, every milestone.
- **No caps, no paywalls, no telemetry.** Ever.
- **Measure, don't demo.** Every failure the audit found is something a demo would
  not have revealed. If an acceptance criterion says *measured*, a video isn't it.

## Workflow

Two buildable targets: the C++ core (CMake) and the React Native app (pnpm +
Turborepo + Gradle). Both have gates, and they are separate.

**Open an issue before you start**, with `## Acceptance criteria` in the body, and
put anything you will run twice into `scripts/`. [AGENTS.md](AGENTS.md) holds the
full working contract and the reasons behind it.

1. Native changes: build and run the verify tools for the area you touched.
   CI runs every `*_verify` tool (`.github/workflows/ci.yml`).
   ```sh
   cmake -S native/audio_core -B native/audio_core/build -G Ninja -DKITBAG_BUILD_TOOLS=ON
   cmake --build native/audio_core/build
   ./native/audio_core/build/metronome_verify   # one of them; all must stay green
   ```
2. `tuner_verify` is a CI gate like the rest (green since #117). **Don't make a
   failing check pass by loosening it.**
3. Before committing, run `bash scripts/preflight.sh` (every CI gate, with
   auto-fixes; `--no-fix` checks only). To run only the lint gate, or have the
   hook run it on each commit:
   ```sh
   bash scripts/install-hooks.sh   # once per clone — pre-commit runs the gate
   bash scripts/lint.sh --staged   # what the hook runs; --staged = touched files
   bash scripts/format.sh          # fix formatting in place
   ```
   The hook lints staged files only: clang-format, clang-tidy and the 400-line
   cap on C++, and eslint on TS/JS. Drift in a file you didn't touch never
   blocks you — but touching a file means bringing it into conformance. The
   clang-tidy step needs the compile DB (configure once with
   `-DCMAKE_EXPORT_COMPILE_COMMANDS=ON`). The gate needs clang-format and
   clang-tidy 23; older versions format differently.
4. PRs against `main`. Conventional commit subjects (`feat:`, `fix:`, `chore:`);
   the body explains *why* when non-obvious. The `commit-msg` hook enforces
   this with commitlint — its type list mirrors `cliff.toml`'s parsers, because
   `CHANGELOG.md` is generated from these subjects and a mislabelled subject
   lands in the wrong section or nowhere (#59).

TS/React changes run their own gate set, all of which CI also runs:

```sh
pnpm -w typecheck        # turbo run typecheck — 12/12 packages
pnpm -w lint             # eslint . --max-warnings 0
pnpm -w test             # vitest via turbo
pnpm -w format           # prettier
pnpm -w generate:check   # generation drift guards (SPEC.md §13.7)
```

Every merge to `main` publishes a signed release through
`.github/workflows/release.yml`; AGENTS.md "Cutting a release" has the version
rule. `packages/app-shell/app.json` holds the version floor, and `versionCode`
is derived from the version in Gradle.

Anything that reaches a screen or the native boundary needs a device before it can
be called done. A green build does not prove the JNI/TurboModule chain is intact —
it was broken from M1 to M3 while every headless gate stayed green.

## Code style

Style is **enforced by config, not honour** — where this section and a config
could disagree, the config wins, because it is the one that runs.

| Area | Config | Gates |
|---|---|---|
| C++ format | `native/audio_core/.clang-format` | Google style, **C++20**, 2-space, 80-col, pointer-left |
| C++ static | `native/audio_core/.clang-tidy` | Naming (members `_`, `kConstant`, `CamelCase` types), **magic numbers**, lean bugprone/perf. Naming, magic numbers, braces and function size gate; rest advisory |
| C++ tests | `native/audio_core/tools/.clang-tidy` | Same, minus magic numbers — fixtures use literal scenario values by design |
| C++ file length | `scripts/lint.sh` | ≤ 400 lines, tests included |
| TS/React | `eslint.config.mjs`, `prettier.config.mjs`, `tsconfig.base.json` | `--max-warnings 0`; strict TS; the §13.1 import zones |

What a linter **can't** check — enforced by the `code-reviewer` agent, which reads
these as its rubric (distinct from `ralph`, which reviews correctness/spec; run
both, see the Ralph loop in `AGENTS.md`):

- **Comments: zero by default, in every file type (source, tests, Gradle, ProGuard, Metro/Babel/ESLint configs, CMake, YAML, shell).** Write one only when the code cannot show a non-obvious *why* (an invariant, an external gotcha), max 2 lines. No narration, no restating names or signatures, no docstrings that repeat the signature, no SPEC recaps, no change history. Shorten or delete narrating comments in code you touch.
- **Comment only the constraint the code can't show** — an ordering reason, an
  epsilon's purpose, why a counter is monotonic. **Never restate the next line,
  never describe intent as behaviour**: a comment claiming title/artist similarity
  matching sat above a loop returning the first result, and it outlived the bug
  long enough to mislead a design file.
- **Three checks before you write a comment.** (1) *Is this why already written at
  the definition?* Rationale belongs there, once — `audio_source_drain.h` restated
  `RampSamples`' own docstring, and two copies of a why are free to drift apart.
  (2) *Am I patching a signature?* `Drain(source, block, start_sample)` takes frames
  and samples in adjacent parameters, so prose has to carry the units — put the
  units in the name instead. (3) *Would a rename absorb it?* Then rename. A name carries **what**; only prose carries
  **why** — never try to name a rationale, and never comment what a name would say.
- **An unnameable function is a merged one.** When no verb fits, it is usually two
  functions: `VerifyBlock` checks ramp order over one span and silence over
  another, unrelated properties, which is why the name is vague. Split it before
  reaching for a clarifying comment.
- **Name a number when it carries non-obvious intent** — a latency bound, a BPM
  range, a DSP threshold. **Leave shared idiom alone**: in a test,
  `60.0 / 120.0 * kSampleRate` reads better than a named constant, and naming only
  your line would be its own inconsistency.
- **C++ method naming is Google's accessor exception** — `PascalCase` for actions
  (`Start`, `SetTempo`), `snake_case` for accessors mirroring state (`is_running`,
  `bar_phase`). The linter can't express this without false-positiving accessors.
- **C++ files ≤ 400 lines** (gated by `lint.sh`); keep TS files about the same
  size (review, not lint). C++20 core, strict TypeScript.
