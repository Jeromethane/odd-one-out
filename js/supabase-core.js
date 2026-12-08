/* ==========================================================================
   ODD WORD GAME — supabase-core.js
   A tiny, dependency-free client for the two Supabase services this game
   uses:  Auth (/auth/v1)  and  the Data API (/rest/v1).

   WHY NO LIBRARY: the project has no build step and uses no frameworks, so
   this small client replaces @supabase/supabase-js for the handful of calls
   we need (anonymous sign-in, admin password sign-in, token refresh,
   sign-out, and GET/POST/DELETE on one table).

   SECURITY NOTES
   • Only the public anon key travels in the browser (see supabase-config.js).
   • There is NO privileged key anywhere in this project. Every request is
     either an anonymous player session or the admin's own sign-in session,
     and the database's Row Level Security decides what each session may do.
   • Tokens are kept in the Storage area handed to createClient() (the
     game uses localStorage so sharing survives refreshes; the admin page
     uses sessionStorage so its session dies with the tab). They are sent
     only to this Supabase project over HTTPS.
   ========================================================================== */
(function () {
  "use strict";

  window.OWG = window.OWG || {};

  var SESSION_KEY = "oddwordgame.supabase.session.v1";
  var REFRESH_MARGIN_MS = 60 * 1000; /* refresh tokens this close to expiry */

  /* ------------------------------------------------------------- config */

  function getConfig() {
    var cfg = window.OWG_SUPABASE || {};
    var url = typeof cfg.url === "string" ? cfg.url.trim().replace(/\/+$/, "") : "";
    var anonKey = typeof cfg.anonKey === "string" ? cfg.anonKey.trim() : "";
    return { url: url, anonKey: anonKey };
  }

  function isConfigured() {
    var cfg = getConfig();
    return cfg.url !== "" && cfg.anonKey !== "";
  }

  /** Read the user id ("sub" claim) out of a JWT without any library. */
  function decodeUserId(jwt) {
    try {
      var part = String(jwt).split(".")[1] || "";
      var b64 = part.replace(/-/g, "+").replace(/_/g, "/");
      var json = atob(b64);
      return JSON.parse(json).sub || "";
    } catch (err) {
      return "";
    }
  }

  /* ------------------------------------------------------- error messages */

  function authFailureMessage(status, data, context) {
    var detail =
      (data && (data.error_description || data.msg || data.message)) || "";

    if (context === "anon" && status === 422) {
      return "Anonymous sign-ins are not enabled in this Supabase project. " +
        "Turn them on: Dashboard -> Authentication -> Sign In / Providers -> Anonymous.";
    }
    if (status === 400 && /invalid login credentials/i.test(detail)) {
      return "Email or password is incorrect.";
    }
    if (status === 429) {
      return "Too many attempts — wait a minute and try again.";
    }
    if (status === 400 || status === 422) {
      return detail || "Supabase could not read the sign-in details.";
    }
    if (status === 401 || status === 403) {
      return detail || "Sign-in was refused.";
    }
    return detail || ("Supabase returned status " + status + ".");
  }

  function restFailureMessage(status, data) {
    var detail = (data && (data.message || data.error_description || data.error)) || "";
    if (status === 401) return "Session expired or not authorized.";
    if (status === 403) return "Not allowed.";
    return detail || ("Server returned status " + status + ".");
  }

  function networkFailure() {
    return { ok: false, error: "Could not reach Supabase — check your internet connection." };
  }

  /* ------------------------------------------------------------- client */

  function createClient(store) {
    var memory = null;

    function readSession() {
      /* The Storage area is authoritative whenever it works: clearing the
         key (Stop sharing, sign out, another tab) must take effect at once.
         The in-memory copy is only a fallback for blocked storage. */
      if (store) {
        try {
          var raw = store.getItem(SESSION_KEY);
          if (!raw) {
            memory = null;
            return null;
          }
          var parsed = JSON.parse(raw);
          if (parsed && parsed.access_token && parsed.refresh_token) {
            memory = parsed;
            return memory;
          }
          memory = null;
          return null;
        } catch (err) {
          /* storage blocked or unreadable: fall back to the memory copy */
          return memory;
        }
      }
      return memory;
    }

    function writeSession(session) {
      memory = session;
      if (!store) return;
      try {
        if (session) store.setItem(SESSION_KEY, JSON.stringify(session));
        else store.removeItem(SESSION_KEY);
      } catch (err) {
        /* private mode: the session simply won't persist */
      }
    }

    function sessionFromPayload(payload) {
      if (!payload || !payload.access_token) return null;
      var expiresIn =
        typeof payload.expires_in === "number" && payload.expires_in > 0
          ? payload.expires_in
          : 3600;
      return {
        access_token: payload.access_token,
        refresh_token: payload.refresh_token || "",
        expires_at: Date.now() + expiresIn * 1000,
        user_id: (payload.user && payload.user.id) || decodeUserId(payload.access_token)
      };
    }

    /* POST to an Auth endpoint. Never rejects: resolves {status, ok, data}. */
    function authPost(path, body, bearer) {
      var cfg = getConfig();
      var headers = { apikey: cfg.anonKey, "Content-Type": "application/json" };
      if (bearer) headers.Authorization = "Bearer " + bearer;
      return fetch(cfg.url + path, {
        method: "POST",
        headers: headers,
        body: JSON.stringify(body || {})
      }).then(function (response) {
        return response
          .json()
          .catch(function () { return null; })
          .then(function (data) {
            return { status: response.status, ok: response.ok, data: data };
          });
      });
    }

    function refreshSession() {
      var current = readSession();
      if (!current || !current.refresh_token) {
        writeSession(null);
        return Promise.resolve({ ok: false, error: "No active session." });
      }
      return authPost(
        "/auth/v1/token?grant_type=refresh_token",
        { refresh_token: current.refresh_token },
        null
      ).then(function (res) {
        var session = res.ok ? sessionFromPayload(res.data) : null;
        if (!session) {
          writeSession(null);
          return { ok: false, error: "Session expired." };
        }
        writeSession(session);
        return { ok: true, session: session };
      }, networkFailure);
    }

    /** The session, refreshed first if it is about to expire. */
    function ensureFreshSession() {
      var current = readSession();
      if (!current) return Promise.resolve({ ok: false, error: "Not signed in." });
      if (current.expires_at - Date.now() > REFRESH_MARGIN_MS) {
        return Promise.resolve({ ok: true, session: current });
      }
      return refreshSession();
    }

    /* ---------------------------------------------------------- public */

    var client = {
      SESSION_KEY: SESSION_KEY,
      isConfigured: isConfigured,
      getSession: readSession,

      /** Create an anonymous player session (no email, no password). */
      signInAnonymously: function () {
        if (!isConfigured()) {
          return Promise.resolve({ ok: false, error: "Supabase is not connected." });
        }
        return authPost("/auth/v1/signup", {}, null).then(function (res) {
          var session = res.ok ? sessionFromPayload(res.data) : null;
          if (!session) {
            return { ok: false, error: authFailureMessage(res.status, res.data, "anon") };
          }
          writeSession(session);
          return { ok: true, error: "", session: session };
        }, networkFailure);
      },

      /** Admin sign-in: email + password checked by Supabase Auth server-side. */
      signInPassword: function (email, password) {
        if (!isConfigured()) {
          return Promise.resolve({ ok: false, error: "Supabase is not connected." });
        }
        return authPost(
          "/auth/v1/token?grant_type=password",
          { email: email, password: password },
          null
        ).then(function (res) {
          var session = res.ok ? sessionFromPayload(res.data) : null;
          if (!session) {
            return { ok: false, error: authFailureMessage(res.status, res.data, "password") };
          }
          writeSession(session);
          return { ok: true, error: "", session: session };
        }, networkFailure);
      },

      refreshSession: refreshSession,
      ensureFreshSession: ensureFreshSession,

      /** Sign out of Supabase Auth (best effort) and drop the local session. */
      signOut: function () {
        var current = readSession();
        var finish = function () {
          writeSession(null);
          return { ok: true };
        };
        if (!current) return Promise.resolve(finish());
        return authPost("/auth/v1/logout", {}, current.access_token).then(finish, finish);
      },

      /**
       * One request to the Data API (/rest/v1...). Requires a live session;
       * resolves { ok, status, data, error } and never rejects.
       */
      rest: function (path, options) {
        var cfg = getConfig();
        var opts = options || {};
        return ensureFreshSession().then(function (fresh) {
          if (!fresh.ok) {
            return { ok: false, status: 401, data: null, error: fresh.error };
          }
          var headers = {
            apikey: cfg.anonKey,
            Authorization: "Bearer " + fresh.session.access_token
          };
          if (opts.body !== undefined) headers["Content-Type"] = "application/json";
          if (opts.prefer) headers.Prefer = opts.prefer;

          var init = { method: opts.method || "GET", headers: headers };
          if (opts.body !== undefined) init.body = JSON.stringify(opts.body);

          return fetch(cfg.url + "/rest/v1" + path, init).then(function (response) {
            return response
              .json()
              .catch(function () { return null; })
              .then(function (data) {
                return {
                  ok: response.ok,
                  status: response.status,
                  data: data,
                  error: response.ok ? "" : restFailureMessage(response.status, data)
                };
              });
          });
        }).catch(networkFailure);
      }
    };

    return client;
  }

  OWG.supabase = {
    isConfigured: isConfigured,
    createClient: createClient,
    SESSION_KEY: SESSION_KEY
  };
})();
