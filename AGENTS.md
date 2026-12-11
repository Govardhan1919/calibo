<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- **Access control lives in the database.** Every table has row-level security keyed on `has_role()` and the `trainer_batch_ids()` / `student_batch_ids()` helpers; UI role checks only hide controls. Why: a student or trainer must not be able to bypass the screens.
- **Reads and writes use the browser `supabase` client under RLS** (`src/lib/queries.ts` for lists, `useAct` in `src/hooks/use-act.ts` for writes). Server functions exist only for work needing the admin client or an outside service: account management (`src/lib/users.functions.ts`) and running code (`src/lib/code-runner.functions.ts`). Why: one enforcement point, less code.
- **Accounts are created by an administrator through `createAccount`**, never by public sign-up; the first admin is created once by `setupFirstAdmin` while no admin exists. Roles are stored only in `user_roles`, one per user.
- **Signed-in pages live under `src/routes/_authenticated/`** and read the person and role with `useMe()`; admin-only routes also redirect in `beforeLoad`. One route per module, role variants inside it.
- **Business rules that must hold for every caller are database triggers** (attendance only for students of the batch, stock cannot go negative, submissions immutable except review, feedback targets). Why: they must hold outside the UI too.
- **Attendance percentage is computed only in `src/lib/attendance.ts`** (present days / marked days) and covered by `src/test/attendance.test.ts`.
- **Code execution goes through `runCode`**, which forwards to the Wandbox sandbox; nothing is executed on the app server.
- **Dates are stored as plain `yyyy-MM-dd` and built with `src/lib/format.ts`**; forms validate with zod schemas before any write.
