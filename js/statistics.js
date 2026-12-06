/* ==========================================================================
   ODD WORD GAME — statistics.js
   All calculations shown on the Home and Statistics screens.
   This module only READS saved data through OWG.storage.
   ========================================================================== */
(function () {
  "use strict";

  window.OWG = window.OWG || {};

  /* Every playable level, in order — derived from the central config in
     game.js, so adding a level there automatically reaches Home,
     Statistics and Choose Level. (game.js loads before this file.) */
  var ALL_LEVELS = OWG.game.LEVEL_ORDER.slice();

  var statistics = {
    ALL_LEVELS: ALL_LEVELS,

    /** How many levels the player has completed (0..totalLevels). */
    levelsCompleted: function () {
      return OWG.storage.getCompletedLevels().length;
    },

    isLevelCompleted: function (level) {
      return OWG.storage.isLevelCompleted(level);
    },

    /**
     * The lowest-numbered level that is not yet completed.
     * Returns null when every level is done.
     */
    nextLevel: function () {
      var completed = OWG.storage.getCompletedLevels();
      for (var i = 0; i < ALL_LEVELS.length; i++) {
        if (completed.indexOf(ALL_LEVELS[i]) === -1) return ALL_LEVELS[i];
      }
      return null;
    },

    /**
     * Which levels may be played right now.
     * Level 1 is always open; each further level opens when the level
     * before it has been completed (Level 4 follows Level 3, and so on).
     */
    unlockedLevels: function () {
      var completed = OWG.storage.getCompletedLevels();
      var unlocked = [];
      for (var i = 0; i < ALL_LEVELS.length; i++) {
        var level = ALL_LEVELS[i];
        if (level === 1 || completed.indexOf(level - 1) !== -1) unlocked.push(level);
      }
      return unlocked;
    },

    isUnlocked: function (level) {
      return this.unlockedLevels().indexOf(level) !== -1;
    },

    /**
     * Display status for one level:
     *   "locked"   – cannot be played yet
     *   "completed"– has been won at least once (can be replayed)
     *   "unlocked" – playable but not yet won
     */
    levelStatus: function (level) {
      var completed = OWG.storage.getCompletedLevels();
      if (completed.indexOf(level) !== -1) return "completed";
      return this.isUnlocked(level) ? "unlocked" : "locked";
    },

    /** Lifetime correct/wrong totals summed over every finished attempt. */
    lifetimeTotals: function () {
      return OWG.storage.getLifetimeTotals();
    },

    /** Most recent finished attempt for a level (win or loss), or null. */
    latestAttempt: function (level) {
      return OWG.storage.getLatestAttempt(level);
    },

    /** Data for the Home page: text + per-level chips. */
    homeProgress: function () {
      var next = this.nextLevel();
      var completed = OWG.storage.getCompletedLevels();
      var chips = ALL_LEVELS.map(function (level) {
        return {
          level: level,
          done: completed.indexOf(level) !== -1,
          locked: !this.isUnlocked(level)
        };
      }, this);

      return {
        nextLevel: next, // null when everything is finished
        nextLevelText: next === null ? "All levels completed!" : "Level " + next,
        completedCount: completed.length,
        totalLevels: ALL_LEVELS.length,
        chips: chips
      };
    },

    /** Format a number of seconds as a friendly "m min s s" string. */
    formatDuration: function (totalSeconds) {
      var seconds = Math.max(0, Math.round(totalSeconds || 0));
      var minutes = Math.floor(seconds / 60);
      var rest = seconds % 60;
      return minutes + " min " + rest + " s";
    },

    /** Format seconds as a countdown clock, e.g. 180 -> "03:00". */
    formatClock: function (totalSeconds) {
      var seconds = Math.max(0, Math.round(totalSeconds || 0));
      var minutes = Math.floor(seconds / 60);
      var rest = seconds % 60;
      var mm = minutes < 10 ? "0" + minutes : String(minutes);
      var ss = rest < 10 ? "0" + rest : String(rest);
      return mm + ":" + ss;
    }
  };

  OWG.statistics = statistics;
})();
