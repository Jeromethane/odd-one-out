/* ==========================================================================
   ODD WORD GAME — supabase-sync.js
   Player-side sharing: EXPLICIT OPT-IN only, then push/delete the record.

   PRIVACY CONTRACT (also shown to the player on the Start page):
   • Nothing leaves the device until the player presses "Yes, share my
     results". Declining (the default) means zero network requests, ever.
   • After agreeing, the game creates an ANONYMOUS Supabase session (no
     email, no password, no personal details) and upserts ONE row holding
     the username plus the complete local statistics JSON.
   • The row is readable ONLY by the player's own session and by the
     creator's admin session (Row Level Security — docs/supabase-schema.sql).
   • "Stop sharing" deletes the row on the server, signs the device out and
     clears the local consent. Local game data is never touched.

   Consent lives in its own localStorage key (oddwordgame.sync.consent.v1)
   so the game save (oddwordgame.data.v1) is never modified by sharing.
   ========================================================================== */
(function () {
  "use strict";

  window.OWG = window.OWG || {};

  var CONSENT_KEY = "oddwordgame.sync.consent.v1";
  var client = OWG.supabase.createClient(window.localStorage);

  /* ----------------------------------------------------------- consent */

  function readConsent() {
    try {
      var raw = window.localStorage.getItem(CONSENT_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      return parsed && parsed.optedIn ? parsed : null;
    } catch (err) {
      return null;
    }
  }

  function writeConsent(value) {
    try {
      if (value) {
        window.localStorage.setItem(
          CONSENT_KEY,
          JSON.stringify({ optedIn: true, at: Date.now() })
        );
      } else {
        window.localStorage.removeItem(CONSENT_KEY);
      }
    } catch (err) {
      /* blocked storage: sharing simply stays off */
    }
  }

  /* ------------------------------------------------------------ pushing */

  function buildRow() {
    var data = OWG.storage.getAll();
    return {
      user_id: client.getSession() ? client.getSession().user_id : "",
      username: data.username || "",
      game_data: data,
      updated_at: new Date().toISOString()
    };
  }

  /**
   * Upload the current statistics. Resolves { ok, skipped?, error? }.
   * NEVER rejects and NEVER sends anything unless the player agreed.
   */
  function push() {
    if (!OWG.supabase.isConfigured() || !readConsent()) {
      return Promise.resolve({ ok: true, skipped: true, error: "" });
    }

    var ensure = client.getSession()
      ? client.ensureFreshSession()
      : client.signInAnonymously();

    return ensure
      .then(function (fresh) {
        if (!fresh.ok) return { ok: false, error: fresh.error };

        var row = buildRow();
        if (!row.user_id) return { ok: false, error: "No player session." };

        return client.rest("/players?on_conflict=user_id", {
          method: "POST",
          body: [row],
          prefer: "resolution=merge-duplicates, return=minimal"
        }).then(function (res) {
          return res.ok
            ? { ok: true, error: "" }
            : { ok: false, error: res.error };
        });
      })
      .catch(function (err) {
        return {
          ok: false,
          error: (err && err.message) || "Sharing failed unexpectedly."
        };
      });
  }

  /* -------------------------------------------------------------- API */

  var sync = {
    CONSENT_KEY: CONSENT_KEY,
    client: client,

    isConfigured: function () {
      return OWG.supabase.isConfigured();
    },

    isOptedIn: function () {
      return readConsent() !== null;
    },

    /**
     * The player AGREED to share. Starts an anonymous session (first time)
     * and uploads the current statistics. Resolves { ok, error }.
     */
    agree: function () {
      if (!OWG.supabase.isConfigured()) {
        return Promise.resolve({
          ok: false,
          error: "Sharing is not available: Supabase is not connected in this copy of the game."
        });
      }

      var session = client.getSession();
      var start = session ? Promise.resolve({ ok: true }) : client.signInAnonymously();

      return start.then(function (res) {
        if (!res.ok) {
          return { ok: false, error: res.error || "Could not start a secure session." };
        }
        writeConsent(true);
        return push().then(function (sent) {
          /* Consent stands even if this particular upload failed: the next
             finished run (or manual retry) will try again. */
          return { ok: true, error: sent.ok ? "" : sent.error, pushed: sent.ok };
        });
      });
    },

    /** The player declined (or withdrew). No network traffic. */
    decline: function () {
      writeConsent(false);
      return Promise.resolve({ ok: true });
    },

    /**
     * Stop sharing: delete the record on the server, sign out, clear consent.
     * Local game data is untouched. Resolves { ok, error } — if the server
     * could not be reached the player is still stopped from sharing, but the
     * error tells them the deletion could not be confirmed.
     */
    stopSharing: function () {
      var session = client.getSession();

      var remove = session
        ? client.rest("/players?user_id=eq." + encodeURIComponent(session.user_id), {
            method: "DELETE"
          })
        : Promise.resolve({ ok: true, error: "" });

      return remove
        .then(function (deleted) {
          return client.signOut().then(function () {
            writeConsent(false);
            if (!deleted.ok) {
              return {
                ok: false,
                error: "Sharing stopped, but your record could not be deleted (" +
                  deleted.error + "). Try again when you are online."
              };
            }
            return { ok: true, error: "" };
          });
        })
        .catch(function (err) {
          writeConsent(false);
          return {
            ok: false,
            error: "Sharing stopped, but your record could not be deleted (" +
              ((err && err.message) || "network error") + ")."
          };
        });
    },

    /** Upload now (used after every finished run and username change). */
    push: push
  };

  OWG.sync = sync;
})();
