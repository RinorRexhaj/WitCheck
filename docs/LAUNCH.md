# Launch checklist

Manual steps that code can't do. Work through them for each environment
(Supabase dev first, then production). Never paste passwords or connection
strings into chat, issues or commits.

## Database role for the app

The app connects as `witcheck_app`, a least-privilege role created by
migration 0006 without a login (`db/app-role.test.ts` lists what it may do).

1. Apply migrations: `pnpm db:migrate` (uses `DATABASE_URL_DIRECT`, the owner).
2. In the Supabase dashboard → SQL editor, give the role a login with a strong,
   new password (generate one in your password manager):

   ```sql
   alter role witcheck_app with login password '<new password>';
   ```

3. Set `DATABASE_URL` to the **transaction pooler** (port 6543) as
   `witcheck_app.<project-ref>` with that password, in `.env.local` for dev and
   in the host's environment variables for production. Keep
   `DATABASE_URL_DIRECT` on the owner role for scripts.
4. Restart the app and play a round. In production the app logs a warning if
   `DATABASE_URL` still connects as another user.

To rotate the password, run the `alter role` again and update `DATABASE_URL`.
