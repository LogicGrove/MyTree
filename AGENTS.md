# MyTree

Spanish TypeScript app. Use Node 24, `npm ci`, then `npm run dev`. Without Supabase variables the dev database is in memory and resets on restart.

- Check `npm test` (SQL), `npm run e2e` (run `npx playwright install chromium` once) and `npm run build` (types + Vite). See `README.md` for Pages setup.
- Public links (`#a/CODE`) let guests send notes. Private links (`#mi/CODE/KEY`) let owners read and delete. Enforce access and Christmas midnight in the creator's zone in PostgreSQL, never by client clock alone.

- Target GitHub Pages on phones and tablets. Provide an alternative for every interaction that depends on an unavailable sensor.
- Keep the reveal in two steps: select and shake an ornament to release a folded note, then rotate to landscape to read it. Vibration should intensify with shake speed and duration.
- In low ambient light, darken the background and switch on the tree lights.
- Prefer [rust-glass](https://github.com/MasterKPG/rust-glass) for controls only if compatible and performant on target devices.
