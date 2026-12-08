/* ==========================================================================
   ODD WORD GAME — admin.js
   The ADMIN-ONLY statistics page (admin.html), connected to Supabase.

   HOW ACCESS IS PROTECTED (nothing here can be bypassed by editing this file)
   • This page holds NO password, NO key and NO player data. The Supabase
     Project URL + public anon key come from js/supabase-config.js.
   • The admin signs in with Supabase Auth (email + password created by YOU
     in the Supabase dashboard). The password is typed at runtime, checked
     by Supabase's servers over HTTPS, and never stored in any file.
   • Rows are read from the players table through the Data API with the
     admin's own session token. The database's Row Level Security policies
     (docs/supabase-schema.sql) return player rows ONLY when the signed-in
     user is registered in admin_users — an unauthenticated request gets
     ZERO rows even though the anon key is public.
   • The session lives in sessionStorage (per tab, cleared on close).

   STATE MACHINE:  setup  ->  login  ->  panel
     setup  : js/supabase-config.js still has empty placeholders
     login  : configured, no live session
     panel  : configured + valid session -> players table
   ========================================================================== */
(function () {
  "use strict";

  var client = null;           /* created on init (sessionStorage client) */
  var boundForm = null;        /* prevents double-binding across init() calls */
  var lastDetail = null;       /* index of the open detail row, or null */

  var els = {};

  /* ------------------------------------------------------------ helpers */

  function decideState(configured, hasSession) {
    if (!configured) return "setup";
    return hasSession ? "panel" : "login";
  }

  function q(id) {
    return document.getElementById(id);
  }

  function show(section) {
    ["setup", "login", "panel"].forEach(function (name) {
      var el = els[name];
      if (el) el.hidden = name !== section;
    });
  }

  function formatDate(value) {
    if (!value) return "—";
    try {
      return new Date(value).toLocaleString();
    } catch (err) {
      return "—";
    }
  }

  function formatSeconds(total) {
    var s = Math.max(0, Math.round(total || 0));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return m > 0 ? m + " min " + r + " s" : r + " s";
  }

  /* ------------------------------------------------- record summarising */

  /**
   * Turn one players row ({username, game_data, updated_at}) into the flat
   * summary the table shows. Pure function — unit-tested in test-runner.
   */
  function summarizePlayer(row) {
    var data = (row && row.game_data) || {};
    var attempts = Array.isArray(data.attempts) ? data.attempts : [];

    var correct = 0;
    var wrong = 0;
    var lastPlayedAt = 0;
    var latestByLevel = {};

    attempts.forEach(function (attempt) {
      correct += Number(attempt.correct) || 0;
      wrong += Number(attempt.wrong) || 0;
      var ended = Number(attempt.endedAt) || 0;
      if (ended > lastPlayedAt) lastPlayedAt = ended;
      /* attempts are stored oldest-first, so the last one wins */
      latestByLevel[attempt.level] = attempt;
    });

    var infinity = data.infinity || null;
    if (infinity) {
      var infEnd = Number(infinity.endedAt) || 0;
      if (infEnd > lastPlayedAt) lastPlayedAt = infEnd;
    }

    var completed = Array.isArray(data.completedLevels)
      ? data.completedLevels.slice().sort(function (a, b) { return a - b; })
      : [];

    return {
      username: (row && row.username) || data.username || "—",
      completedLevels: completed,
      levelsDone: completed.length,
      correct: correct,
      wrong: wrong,
      lastPlayedAt: lastPlayedAt || null,
      infinity: infinity
        ? {
            plays: Number(infinity.plays) || 0,
            correct: Number(infinity.correct) || 0,
            wrong: Number(infinity.wrong) || 0,
            rounds: Number(infinity.rounds) || 0,
            timeStayed: Number(infinity.timeStayed) || 0
          }
        : null,
      latestByLevel: latestByLevel
    };
  }

  /** The expandable "Details" block: per-level results + Infinity breakdown. */
  function buildDetailHtml(summary) {
    var parts = [];

    parts.push(
      "<strong>Completed levels:</strong> " +
        (summary.completedLevels.length
          ? summary.completedLevels.map(function (l) { return "Level " + l; }).join(", ") +
            " (" + summary.levelsDone + " / 6)"
          : "none yet")
    );

    var levelLines = [];
    for (var level = 1; level <= 6; level++) {
      var attempt = summary.latestByLevel[level];
      if (!attempt) continue;
      levelLines.push(
        "Level " + level + " — " +
        (attempt.outcome === "win" ? "completed" : "lost (" + (attempt.reason || "end") + ")") +
        ", " + attempt.correct + " correct / " + attempt.wrong + " wrong" +
        (typeof attempt.timeTaken === "number" ? ", " + formatSeconds(attempt.timeTaken) : "")
      );
    }
    parts.push(
      "<strong>Latest result per level:</strong><br>" +
        (levelLines.length ? levelLines.join("<br>") : "no finished level yet")
    );

    parts.push(
      "<strong>Infinity Mode:</strong> " +
        (summary.infinity
          ? summary.infinity.plays + (summary.infinity.plays === 1 ? " run" : " runs") +
            " — latest " + summary.infinity.correct + " correct / " +
            summary.infinity.wrong + " wrong in " +
            formatSeconds(summary.infinity.timeStayed) + " stayed" +
            (summary.infinity.rounds ? " (" + summary.infinity.rounds + " rounds)" : "")
          : "never played")
    );

    parts.push(
      "<strong>Totals:</strong> " + summary.correct + " correct / " +
        summary.wrong + " wrong answers"
    );

    return parts.join("<br>");
  }

  /* --------------------------------------------------------- rendering */

  function renderPlayers(rows) {
    if (!els.tbody) return;
    els.tbody.innerHTML = "";
    lastDetail = null;

    var summaries = (rows || []).map(summarizePlayer);
    var hasRows = summaries.length > 0;
    if (els.table) els.table.hidden = !hasRows;
    if (els.empty) els.empty.hidden = hasRows;

    summaries.forEach(function (summary, index) {
      var infinityText = summary.infinity
        ? summary.infinity.correct + " correct · " +
          formatSeconds(summary.infinity.timeStayed) + " stayed"
        : "—";

      var tr = document.createElement("tr");
      [
        summary.username,
        summary.levelsDone + " / 6",
        String(summary.correct),
        String(summary.wrong),
        formatDate(summary.lastPlayedAt),
        infinityText
      ].forEach(function (value, cellIndex) {
        var td = document.createElement("td");
        td.textContent = value;
        if (cellIndex === 0 || cellIndex === 4 || cellIndex === 5) td.className = "muted";
        tr.appendChild(td);
      });

      var actionTd = document.createElement("td");
      var detailBtn = document.createElement("button");
      detailBtn.type = "button";
      detailBtn.className = "admin-detail-btn";
      detailBtn.setAttribute("data-detail-index", String(index));
      detailBtn.textContent = "Details";
      actionTd.appendChild(detailBtn);
      tr.appendChild(actionTd);

      els.tbody.appendChild(tr);

      /* hidden second row that the Details button opens */
      var detailTr = document.createElement("tr");
      detailTr.className = "admin-detail-row";
      detailTr.hidden = true;
      detailTr.setAttribute("data-detail-for", String(index));
      var detailTd = document.createElement("td");
      detailTd.colSpan = 7;
      detailTd.innerHTML = '<div class="admin-detail"></div>';
      detailTr.appendChild(detailTd);
      els.tbody.appendChild(detailTr);
    });

    els.summaries = summaries;
  }

  function toggleDetail(index) {
    if (!els.tbody) return;
    var detailRow = els.tbody.querySelector('[data-detail-for="' + index + '"]');
    if (!detailRow) return;

    var opening = detailRow.hidden;
    /* close whatever was open */
    var openRows = els.tbody.querySelectorAll(".admin-detail-row");
    for (var i = 0; i < openRows.length; i++) openRows[i].hidden = true;
    var openBtns = els.tbody.querySelectorAll(".admin-detail-btn");
    for (var j = 0; j < openBtns.length; j++) openBtns[j].setAttribute("aria-expanded", "false");

    if (opening) {
      var summary = els.summaries && els.summaries[index];
      var holder = detailRow.querySelector(".admin-detail");
      if (holder && summary) holder.innerHTML = buildDetailHtml(summary);
      detailRow.hidden = false;
      var btn = els.tbody.querySelector('[data-detail-index="' + index + '"]');
      if (btn) btn.setAttribute("aria-expanded", "true");
      lastDetail = index;
    } else {
      lastDetail = null;
    }
  }

  /* -------------------------------------------------------- data access */

  function toLogin(message) {
    show("login");
    if (els.loginError) els.loginError.textContent = message || "";
  }

  /** Read the players table. Only ever called with a live admin session. */
  function loadPlayers() {
    if (!client) return Promise.resolve();
    if (els.error) els.error.textContent = "";
    if (els.who) els.who.textContent = "Signed in";

    /* Step 1: is this account registered as an admin? */
    return client
      .rest("/admin_users?select=id,email&limit=1")
      .then(function (adminCheck) {
        if (adminCheck.status === 401) {
          return client.signOut().then(function () {
            toLogin("Session expired. Please sign in again.");
            return null;
          });
        }
        if (!adminCheck.ok) {
          if (els.error) els.error.textContent = "Could not verify admin access: " + adminCheck.error;
          return null;
        }
        var rows = Array.isArray(adminCheck.data) ? adminCheck.data : [];
        if (rows.length === 0) {
          /* Authenticated, but not in admin_users — show nothing at all. */
          return client.signOut().then(function () {
            toLogin("This account is not registered as an admin. " +
              "Run the admin-registration step in docs/supabase-schema.sql.");
            return null;
          });
        }

        /* Step 2: RLS only returns rows for the registered admin. */
        return client
          .rest("/players?select=username,game_data,updated_at&order=updated_at.desc")
          .then(function (players) {
            if (players.status === 401) {
              return client.signOut().then(function () {
                toLogin("Session expired. Please sign in again.");
                return null;
              });
            }
            if (!players.ok) {
              if (els.error) els.error.textContent = "Could not load players: " + players.error;
              return null;
            }
            renderPlayers(Array.isArray(players.data) ? players.data : []);
          });
      })
      .catch(function (err) {
        if (els.error) {
          els.error.textContent = "Could not load players: " +
            ((err && err.message) || "network error");
        }
      });
  }

  function signIn(email, password) {
    if (els.loginError) els.loginError.textContent = "";
    return client.signInPassword(email, password).then(function (res) {
      if (!res.ok) {
        if (els.loginError) els.loginError.textContent = res.error;
        return false;
      }
        show("panel");
      return loadPlayers().then(function () { return true; });
    });
  }

  function signOut() {
    return client.signOut().then(function () {
      if (els.loginError) els.loginError.textContent = "";
      toLogin("");
    });
  }

  /* -------------------------------------------------------------- init */

  function init() {
    client = OWG.supabase.createClient(window.sessionStorage);

    els.setup = q("admin-setup");
    els.login = q("admin-login");
    els.panel = q("admin-panel");
    els.loginForm = q("admin-login-form");
    els.loginError = q("admin-login-error");
    els.email = q("admin-email");
    els.password = q("admin-password");
    els.who = q("admin-who");
    els.error = q("admin-error");
    els.table = q("admin-table");
    els.tbody = q("admin-tbody");
    els.empty = q("admin-empty");

    if (!els.loginForm) return; /* not on the admin page */

    var configured = OWG.supabase.isConfigured();
    var session = client.getSession();
    var state = decideState(configured, Boolean(session));
    show(state);
    if (state === "panel") loadPlayers();

    if (boundForm === els.loginForm) return; /* already bound */
    boundForm = els.loginForm;

    els.loginForm.addEventListener("submit", function (event) {
      event.preventDefault();
      var email = els.email ? els.email.value.trim() : "";
      var password = els.password ? els.password.value : "";
      if (!email || !password) {
        if (els.loginError) els.loginError.textContent = "Enter both email and password.";
        return;
      }
      signIn(email, password).then(function () {
        if (els.password) els.password.value = "";
      });
    });

    var refreshBtn = q("admin-refresh");
    if (refreshBtn) {
      refreshBtn.addEventListener("click", function () { loadPlayers(); });
    }

    var logoutBtn = q("admin-logout");
    if (logoutBtn) {
      logoutBtn.addEventListener("click", function () { signOut(); });
    }

    if (els.tbody) {
      els.tbody.addEventListener("click", function (event) {
        var btn = event.target.closest ? event.target.closest("[data-detail-index]") : null;
        if (!btn) return;
        toggleDetail(parseInt(btn.getAttribute("data-detail-index"), 10));
      });
    }
  }

  var api = {
    init: init,
    decideState: decideState,
    summarizePlayer: summarizePlayer,
    buildDetailHtml: buildDetailHtml,
    loadPlayers: loadPlayers,
    signIn: signIn,
    signOut: signOut
  };

  window.OWG_ADMIN = api;

  /* Auto-start only on the real admin page (which contains the form). */
  if (document.getElementById("admin-login-form")) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", init);
    } else {
      init();
    }
  }
})();
