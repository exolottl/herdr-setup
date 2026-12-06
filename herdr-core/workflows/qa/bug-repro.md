Use when a bug is reported, before anyone touches the fix.
1. Restate the bug: expected vs actual, where seen, when it started (if known: `git log -S<symbol>` or `git bisect` between a good and a bad commit).
2. Reproduce with the smallest input: a test, a curl, a script. Record the exact command and output.
3. Write a failing test in the repo's test style that captures it; run it, confirm it fails for the bug's reason.
4. Send the owner: steps, failing test path, output, and your best guess at the cause with file:line. Mark the guess as a guess.
5. After the owner's fix: run the test and the neighbouring tests; report pass/fail.
Check: a test exists that failed before the fix and passes after.
