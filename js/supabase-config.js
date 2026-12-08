/* ==========================================================================
   ODD WORD GAME — supabase-config.js
   THE ONLY FILE YOU EDIT to connect the game to Supabase.

   This file is PUBLIC by design: the browser must know where the database
   lives. Two rules to remember:

     1. The anon (publishable) key below is NOT a secret. It is meant to be
        shipped to browsers — the database's Row Level Security policies
        (docs/supabase-schema.sql) are what keep player data private.
     2. Never paste the service_role / secret key here, into any other file,
        or anywhere in this repository. This game never needs it: there is
        no server code in the project at all.

   Where to find both values:
     Supabase Dashboard -> your project -> Connect (or Project Settings ->
     API) -> "Project URL" and the "anon public" / publishable key.

   Until both fields are filled in, the game keeps everything local and the
   admin page shows its setup notice — nothing is sent anywhere.
   ========================================================================== */
window.OWG_SUPABASE = {
  /* e.g. "https://YOUR-PROJECT-REF.supabase.co" */
  url: "",

  /* e.g. "YOUR-ANON-OR-PUBLISHABLE-KEY"  (the public "anon" key) */
  anonKey: ""
};
