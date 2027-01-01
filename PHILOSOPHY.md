# Philosophy

How HelpBox code should be written.

1. **Keep it simple.** Choose the smallest solution that works. Prefer deleting code to adding it.
2. **Share the logic.** Every site runs the same passenger app, staff app and server code. Write something once and reuse it.
3. **Keep integrations slim.** An integration is the regular app with its own settings, logo, colours and images. It has no logic of its own.
4. **Remove what is unused.** Old screens, settings, styles, text and dependencies go as soon as nothing needs them.
5. **Put things where they belong.** Code for one app lives in that app, code for both lives in `shared`, and brand files live with their brand. Keep folders few and obvious.
6. **Clients only use our API.** They show screens and call the backend, which does the real work. Supabase auth belongs in the backend: clients never talk to Supabase directly.
7. **Keep one design.** Design changes go in the shared layout so every site stays consistent. A refactor never changes how the app looks.
8. **Try features on Beta first.** A new feature is a setting that only Beta turns on. The call recap is one: `recap: true`.
9. **One branch per client, one code base.** A client's branch decides when that client gets an update. What makes the client different stays in its integration folder, so the branches never grow apart.
10. **Don't break anything.** Every site passes the same tests before a change is published.
