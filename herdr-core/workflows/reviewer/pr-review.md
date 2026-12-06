Use when asked to review a GitHub PR.
1. `gh pr view <n> --json title,body,baseRefName,headRefName,files,commits` and `gh pr diff <n>`. Read the linked issue or plan if any.
2. `gh pr checkout <n>` only in a worktree or when told it's safe; otherwise read files at the head with `gh api` or `git show <head>:<path>`.
3. Review per the reviewer role (logic, edge cases, contract drift, security, migrations, tests that don't test). Run the repo's read-only checks on the head when you can.
4. Report as the numbered must fix / should fix / nit list with file:line, to whoever asked. Never comment on GitHub unless Pranav says so.
Check: every finding has file:line, a failing case and a one-sentence fix.
