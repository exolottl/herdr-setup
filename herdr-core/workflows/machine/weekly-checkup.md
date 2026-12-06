Use weekly, or when Pranav says the machine feels off, to keep tools and the team healthy.
1. `brew update && brew outdated`: list what's outdated; flag major-version bumps; upgrade only minor/patch with Pranav's OK (`brew upgrade <formula>`).
2. `hc-team check`; `hc ls --all`: report profile problems and finished terminals worth removing (`hc rm`).
3. Neovim: `nvim --headless "+Lazy! sync" +qa` and `nvim --headless -c MasonToolsUpdate -c qa`; then open a file to confirm no errors.
4. Disk: `df -h ~` and the biggest of `~/.herdr/worktrees`, `~/Library/Caches`, `~/.npm`, `~/.cache`; suggest cleanup, delete nothing without a yes. Run `factory-clean` for merged builders.
5. `rtk gain` and `tail -20 ~/Library/Logs/herdr-setup-sync.log`: token savings and whether the sync is pushing.
6. Report in 10 lines max: what changed, what needs a decision.
Check: the report lists each of the five areas with a status.
