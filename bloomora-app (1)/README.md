# Bloomora app

## 1. Backend (once)
1. Create a project at supabase.com. Run `supabase/schema.sql` in its SQL Editor.
2. Get an API key at platform.claude.com (usage is paid).
3. `npx supabase login`
   `npx supabase link --project-ref YOUR_REF`
   `npx supabase secrets set ANTHROPIC_API_KEY=your_key`
   `npx supabase functions deploy ai`
4. Put the project URL and anon key in `www/config.js`. Never put the Claude key there.

## 2. App (needs Node 22+)
    npm install
    npm run web
    npx cap add android
    npx cap add ios
    npx cap sync
    npx cap open android   # needs Android Studio
    npx cap open ios       # needs a Mac with Xcode
After editing `www`, run `npm run sync`.

## Test on real phones
Sign up, chat, attach a photo, take a quiz, set a reminder, sign in on a second device.
Voice input and file picking may behave differently inside the app; iPhone also needs
microphone and speech permission text in Info.plist.

## Before publishing
- Your users include children: get legal advice on India's DPDP Act (parental consent),
  add a privacy policy, and check Google Play's Families policy and Apple's age rules.
- Plans page is hidden: paid digital plans generally need the stores' billing systems.
- If two devices edit while offline, the newer save replaces the other.
