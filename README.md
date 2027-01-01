# Shyklo

Know the people around you. Find someone nearby, wave, and talk only if you both want to.

Shyklo is an installable web app (PWA) for Android and iPhone, built with React, TypeScript and Vite.

## Run it

```
npm install
npm run dev      # local development
npm run build    # production build in dist/
```

## Server

Shyklo runs on Supabase. To set up a project:

1. Paste all of `supabase/setup.sql` into the SQL Editor and run it. It is safe to run again.
2. In Authentication > URL Configuration, set the Site URL to the address of the app.
3. In Authentication > Sign In / Providers > Email, choose whether people must confirm their email.

No table can be read or changed directly from the app. Everything goes through the functions in `setup.sql`, which check who is asking.

- `src/server.ts` holds the project address and publishable key, which are meant to be public. Never commit a secret or service_role key.
- `src/store.ts` holds all state and actions.
- `src/media.ts` handles photos, videos and voice notes.

To run against another project, set `VITE_SUPABASE_URL` and `VITE_SUPABASE_KEY`.

## Looking after it

In the Table Editor, `reports` lists what people have reported. To remove someone, tick `banned` on their row in `profiles`.

## Credits

The blurred portraits are generated and show no real person.
