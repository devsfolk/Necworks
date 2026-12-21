# Repository rules for future agents

- Change only files named in the task.
- Never refactor or reformat unrelated files.
- Machine and content data lives in `content/*.json`; adding a machine means adding a file, never editing other machines.
- Run `npm run verify` before every push; it includes smoke tests. Never push if it fails.
- Do not delete or weaken a test to make verify pass. If a test fails, fix the code.
- Work on a branch; never commit to `main`.
- Stage only changed files.
- Never invent specs, numbers, awards, or customer names.
- Never write secrets to the repository.
- Never expose privileged backend credentials in browser code, environment examples, or client-facing configuration.
- Every new database table must have row level security enabled and appropriate policies.
- Files in `supabase/migrations/` are run manually by the owner; agents must never apply them to a live project.
- Admin pages must always check `is_admin()` server-side before showing protected data.
- Dashboard content uses only public credentials and signed-in admin sessions; every admin action checks `is_admin()` on the server.
- Write UTF-8 files with LF line endings. Do not use PowerShell `Set-Content`, `Out-File`, or `>` redirection; use a patch tool or `node fs.writeFileSync(path, text, 'utf8')`.
