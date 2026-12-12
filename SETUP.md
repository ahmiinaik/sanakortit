# Setting up accounts and publishing

The app works without any of this (progress is then saved on each device only). These steps add accounts with cloud saving, then put the app online.

## 1. Supabase (accounts and cloud storage)

1. Create a free account at https://supabase.com and a **New project**.
   - Region: an EU one (for example Frankfurt or Stockholm), because the users are in Finland (GDPR).
   - Save the database password somewhere safe; the app does not need it.
2. **SQL Editor → New query**: paste all of `supabase/schema.sql` and press **Run**.
3. **Authentication → Sign In / Providers → Email**: keep Email enabled. Turning off "Confirm email" is not needed; sign-in codes confirm the address.
4. **Authentication → Emails (templates) → Magic Link**: make the email show the code as well as the link, for example:
   ```html
   <h2>Your Sanakortit sign-in code</h2>
   <p>Enter this code in the app: <strong>{{ .Token }}</strong></p>
   <p>Or tap this link on the same device: <a href="{{ .ConfirmationURL }}">Sign in</a></p>
   ```
   Do the same for the **Confirm signup** template (first-time sign-ups get that one).
5. **Authentication → URL Configuration**: set **Site URL** to the published address (step 2 below, e.g. `https://yourname.github.io/sanakortit/`) and add it under **Redirect URLs**. Add `http://localhost:8000/` too for testing on your Mac.
6. **Project Settings → API** (or **Data API**): copy the **Project URL** and the **anon public** key into `config.js`. Add your name and contact email there too (shown on the About and Privacy pages).
7. Before sharing widely: Supabase's built-in email sender has a very low hourly limit and is meant for testing. Set up your own email sender under **Authentication → SMTP Settings** (for example Resend or Brevo, both have free tiers).
8. The free plan pauses a project after a week without activity. Restore it from the dashboard if that happens, or move to the Pro plan once people depend on it.

Feedback that people send appears in **Table Editor → feedback**.

## 2. GitHub Pages (putting the app online)

1. Create a free account at https://github.com and a new **public** repository called `sanakortit` (no README).
2. Push this folder to it (Claude can do this for you; you sign in to GitHub once on the Mac).
3. In the repository: **Settings → Pages → Build and deployment → Deploy from a branch → main / (root)**. After a minute the app is at `https://<your-username>.github.io/sanakortit/`.
4. Every later change: commit and push; the site updates within a minute or two.

## 3. Testing on the Mac

In this folder run `python3 -m http.server 8000` and open http://localhost:8000. (Opening index.html directly works too, but install and offline mode need a web server.)
