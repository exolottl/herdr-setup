# Reviewer lessons (paathz)

Bug classes Pranav caught in PR review. Check every diff for them. Each entry: the check, then where it came from.

## 1. Mongoose `save()` skips fields it thinks did not change

`save()` writes only paths that differ from the loaded document. If code sets a field to the value it was already loaded with, Mongoose writes nothing for it. If another writer changed that field in the database between the load and the save, the change is not undone, so the second write is lost.

- **Check:** any load → mutate → `save()` path that can race with an atomic `findOneAndUpdate` / `updateOne` on the same fields. This matters most when the PR adds a new atomic writer, such as a sweep, cron job, login hook or middleware.
- **Failure:** the API reports success and the audit row agrees, but the database still holds the other writer's value. Nothing corrects it later.
- **Fix:** call `doc.markModified('<field>')` for each field before `save()`, or use one conditional atomic update.
- **Source:** PR #1485 `user-suspension.service.ts` `suspend()`. An admin re-suspend was lost when the expiry lift ran between the load and the save. The account stayed ACTIVE.

## 2. Mirroring an atomic update onto the in-memory doc leaves it "dirty"

A helper does an atomic DB update, then copies the same values onto the caller's document so the request carries on. The document now has those paths marked modified. Any later `save()` on that document, even much later in the same request, writes them again over a newer concurrent change.

- **Check:** helpers that do an atomic write AND mutate the document passed in. Trace every caller to see whether it calls `save()` on that document afterwards, especially after slow work such as bcrypt or external calls.
- **Fix:** after mirroring, call `doc.unmarkModified(path)` for those paths. Do not do this inside a shared helper whose other callers rely on `save()` to write those fields.
- **Source:** PR #1485 `liftIfExpired` → `applyLift`, then `resetPassword` → `user.save()` (`auth.service.ts`). This undid a newer admin suspension.

## 3. A new reader of a field: check every writer of the related state

When a PR starts acting on a field that was ignored before (e.g. `suspendedUntil` now drives an automatic lift), each code path that sets the related state must also set or clear that field.

- **Check:** grep every place that sets the state (e.g. `status = SUSPENDED`), not only the paths in the diff. Look at self-service paths (deactivate account), GDPR erasure, admin PUT and moderation.
- **Legacy rows:** old endpoints may have left stale values. A listing or backfill in the deploy checklist must find ALL stale rows, including future-dated ones. A filter like `$lte: now` only finds the ones already past.
- **Source:** PR #1485 `user.service.ts` `deactivateAccount` set SUSPENDED but left `suspendedUntil`. The sweep would reopen a self-deactivated account. The GDPR path was fixed in the PR; this one was missed.

## 4. Race tests must use a real document

Tests that mock `findOneAndUpdate` or the lift helper cannot show a lost write. For every race in the findings, require a test that saves a real Mongoose document against in-memory MongoDB, e.g. `tests/integration/backend/auth-login.test.ts`. Also flag a caller of the new logic that has no test, such as `resetPassword` in #1485.

## 5. Every review checks modularity, reusability, existing patterns, conventions and the simplest form

Do this in every review, even one where nothing is broken. Pranav's reviews regularly list cleanup and convention findings alongside the bugs.

- **Modularity:** each function does one thing, and logic sits in the layer that owns it. Flag god-functions that keep growing, helpers in the wrong file and copy-pasted blocks.
- **Reusability:** redundant code piles up fast and makes someone else's code hard to review. Flag logic that the diff writes twice, or that already exists elsewhere in a slightly different form. Ask for one shared helper, constant or component, placed where both callers can import it (`common/` for code shared across packages). Examples from #1640:
  - the over-limit message built four times in one component;
  - the skills caps copied in the backend and in processing;
  - the 120 s timeout in two files.

  A new function that only fits its one caller where a general one would serve both is a **should fix**.
- **Existing patterns:** before accepting new code, grep for how the repo already does it: a helper, util, constant, error type, schema, hook or service. Flag a re-implementation and name the existing code (file:line). Example: `FIELD_LIMITS.*` and `I18nKeys.*` existed while the code still used bare literals (#1640).
- **Conventions:** check every rule in `CLAUDE.md`, `agents.md`, `CONTEXT.md` and `docs/REVIEW_CHECKLIST.md`, and cite the rule.
  - Translations go in en.json only.
  - Config, not `.env`.
  - uuid ids.
  - A CHANGELOG entry in each package touched.
  - A Bruno spec for every API change.
  - A deploy-checklist entry for every manual deploy step.
  - Imports at the top of the file.
  - Docs and comments on functions.
- **Simplest, shortest form:** push for the most direct code that is still clear. Flag needless branches and ternaries (e.g. `x === undefined ? s : s.slice(0, x)` when `slice(0, undefined)` already returns the whole string), redundant copies, casts and checks, dead code, one-use indirection, the same literal repeated across files (one named constant instead), and comments that recount history instead of explaining why. Give the shorter version as code.
- **Severity:** report these as **should fix** or **nit**. Report one as **must fix** only when it hides a real bug.

## How Pranav writes a finding

- A bold headline that gives the verdict and the effect in plain words, e.g. "**Should fix before merge: an admin re-suspend can be lost if the lift runs at the same moment.**"
- Then the exact sequence, the cause, and what the user or admin sees.
- Say "Reproduced against in-memory MongoDB" only when you actually reproduced it, and say what you don't know (e.g. whether production has such rows).
- Then the fix as a short code block, and which tests it breaks or needs.
- When the buggy line is outside the diff, anchor on the nearest diff line and say so.
