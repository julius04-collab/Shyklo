# Shyklo

Know the people around you. Find someone nearby, wave, and talk only if you both want to.

Shyklo is an installable web app (PWA) for Android and iPhone, built with React, TypeScript and Vite.

## Run it

```
npm install
npm run dev      # local development
npm run build    # production build in dist/
```

## Status: preview

There is no server yet. Log in accepts anything, the people are samples, and everything is stored on the device.
Next is Supabase for accounts, nearby people, chat and photo storage.

- `src/store.ts` holds all state and actions. This is the file to connect to Supabase.
- `src/data.ts` holds sample people and posts.
- `src/media.ts` stores photos, videos and voice notes, and enforces the limits.

Never commit secret keys. Only the Supabase project URL and publishable key belong in the app.

## Credits

`public/people/coffee.jpg` is from the scikit-image sample data (photo by Rachel Michetti, CC0). The blurred portraits are generated and show no real person.
