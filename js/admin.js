/* ==========================================================================
   ODD WORD GAME — admin.js
   Viewer for the ADMIN-ONLY statistics page (admin.html).

   WHAT THIS FILE IS — AND IS NOT
   • The game saves every player's data in that player's OWN browser
     (localStorage), so the game itself never uploads anything and this page
     cannot collect results on its own.
   • To see all players' results you need a central backend: a database plus
     an HTTPS API that authenticates admins server-side and returns rows
     only to a verified session. The full architecture, schema and API
     contract are documented in docs/backend-and-admin.md.
   • This file contains NO password, NO API key and NO token — only a plain
     base URL (a URL is not a secret). The admin password is typed into the
     form at runtime and verified by the backend, never by this code.
   • No player data is public: nothing is fetched before sign-in, the API
     must refuse unauthenticated requests (401), and the session token lives
     in sessionStorage (per tab, cleared on close) — never in localStorage.

   BACKEND API CONTRACT (what the backend in the docs must provide)
     POST {API_BASE}/admin/login
          body:     { "username": "...", "password": "..." }
          200:      { "token": "...", "expiresInSeconds": 3600 }
          401:      { "error": "Invalid credentials" }
     GET  {API_BASE}/admin/players
          header:   Authorization: Bearer <token>
          200:      { "players": [ {
                        "username": "...",
                        "completedLevels": [1,2,3],
                        "correct": 42,
                        "wrong": 7,
                        "lastPlayedAt": 1712345678900,
                        "infinity": { "plays": 2, "correct": 30,
                                      "timeStayed": 347 } | null
                      } ] }
          401:      { "error": "Unauthorized" }
   ========================================================================== */
(function () {
  "use strict";

  /* Plain origin of your backend — e.g. "https://api.example.com".
     Leave "" to show the setup panel. This is NOT a secret. */
  var API_BASE = "";

  var TOKEN_KEY = "owg.admin.token";

  var setupEl = document.getElementById("admin-setup");
  var loginEl = document.getElementById("admin-login");
  var panelEl = document.getElementById("admin-panel");
  var loginForm = document.getElementById("admin-login-form");
  var loginError = document.getElementById("admin-login-error");
  var whoEl = document.getElementById("admin-who");
  var errorEl = document.getElementById("admin-error");
  var tableEl = document.getElementById("admin-table");
  var tbodyEl = document.getElementById("admin-tbody");
  var emptyEl = document.getElementById("admin-empty");

  function show(section) {
    [setupEl, loginEl, panelEl].forEach(function (el) {
      if (el) el.hidden = el !== section;
    });
  }

  function getToken() {
    try { return sessionStorage.getItem(TOKEN_KEY) || ""; }
    catch (err) { return ""; }
  }

  function setToken(token) {
    try {
      if (token) sessionStorage.setItem(TOKEN_KEY, token);
      else sessionStorage.removeItem(TOKEN_KEY);
    } catch (err) { /* private mode: sign-in simply won't persist */ }
  }

  function formatDate(value) {
    if (!value) return "—";
    try {
      return new Date(value).toLocaleString();
    } catch (err) {
      return "—";
    }
  }

  /* ---------------------------------------------------------------- render */

  function renderPlayers(players) {
    tbodyEl.innerHTML = "";
    var hasRows = players.length > 0;
    tableEl.hidden = !hasRows;
    emptyEl.hidden = hasRows;

    players.forEach(function (player) {
      var infinity = player.infinity;
      var infinityText = infinity
        ? infinity.correct + " correct · " + infinity.timeStayed + "s"
        : "—";

      var tr = document.createElement("tr");
      [
        player.username || "—",
        (player.completedLevels ? player.completedLevels.length : 0) + " / 6",
        String(player.correct || 0),
        String(player.wrong || 0),
        formatDate(player.lastPlayedAt),
        infinityText
      ].forEach(function (value, index) {
        var td = document.createElement("td");
        td.textContent = value;
        if (index === 0 || index === 4 || index === 5) td.className = "muted";
        tr.appendChild(td);
      });
      tbodyEl.appendChild(tr);
    });
  }

  /* ----------------------------------------------------------------- data */

  function loadPlayers() {
    errorEl.textContent = "";
    whoEl.textContent = "Signed in";

    return fetch(API_BASE + "/admin/players", {
      headers: { Authorization: "Bearer " + getToken() }
    }).then(function (response) {
      if (response.status === 401) {
        // Session refused by the backend — back to the login form.
        setToken("");
        show(loginEl);
        loginError.textContent = "Session expired. Please sign in again.";
        return null;
      }
      if (!response.ok) throw new Error("Server returned " + response.status);
      return response.json();
    }).then(function (data) {
      if (data) renderPlayers(data.players || []);
    }).catch(function (err) {
      errorEl.textContent = "Could not load players: " + err.message;
    });
  }

  /* ----------------------------------------------------------------- auth */

  if (!API_BASE) {
    show(setupEl);
  } else if (getToken()) {
    show(panelEl);
    loadPlayers();
  } else {
    show(loginEl);
  }

  if (loginForm) {
    loginForm.addEventListener("submit", function (event) {
      event.preventDefault();
      loginError.textContent = "";

      var username = document.getElementById("admin-username").value.trim();
      var password = document.getElementById("admin-password").value;
      if (!username || !password) {
        loginError.textContent = "Enter both username and password.";
        return;
      }

      // Credentials go to the BACKEND over HTTPS and are verified there.
      // They are never checked, stored or echoed back by this script.
      fetch(API_BASE + "/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username, password: password })
      }).then(function (response) {
        if (response.status === 401) {
          loginError.textContent = "Invalid username or password.";
          throw new Error("unauthorized");
        }
        if (!response.ok) throw new Error("Server returned " + response.status);
        return response.json();
      }).then(function (data) {
        if (!data || !data.token) throw new Error("No session token issued");
        setToken(data.token);
        document.getElementById("admin-password").value = "";
        show(panelEl);
        return loadPlayers();
      }).catch(function (err) {
        if (err.message !== "unauthorized") {
          loginError.textContent = "Sign-in failed: " + err.message;
        }
      });
    });
  }

  var refreshBtn = document.getElementById("admin-refresh");
  if (refreshBtn) refreshBtn.addEventListener("click", loadPlayers);

  var logoutBtn = document.getElementById("admin-logout");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", function () {
      setToken("");
      show(loginEl);
      loginError.textContent = "";
    });
  }
})();
