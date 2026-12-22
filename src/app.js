(function () {
  var STORAGE_KEY = "itp_state_v1";
  var HERO_ERAS = ["1-1-8", "2-3-5", "wm", "mm", "4-2-4", "total-football", "4-4-2-press", "4-3-3-false9"];
  var DEFAULT_UNLOCKED = ["1-1-8", "2-3-5"];

  var episodes = Array.isArray(window.EPISODES) ? window.EPISODES : [];
  var formations = window.FORMATIONS || {};
  var glossary = window.GLOSSARY || {};

  function defaultState() {
    return {
      currentEpisodeId: null,
      completed: [],
      solvedPuzzles: {},
      unlockedFormations: DEFAULT_UNLOCKED.slice(),
      unlockedBadges: [],
      theme: "dark",
      showLabels: true
    };
  }

  function loadState() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      var parsed = JSON.parse(raw);
      var base = defaultState();
      return {
        currentEpisodeId: typeof parsed.currentEpisodeId === "string" ? parsed.currentEpisodeId : null,
        completed: Array.isArray(parsed.completed) ? parsed.completed : [],
        solvedPuzzles: parsed.solvedPuzzles && typeof parsed.solvedPuzzles === "object" ? parsed.solvedPuzzles : {},
        unlockedFormations: Array.isArray(parsed.unlockedFormations)
          ? Array.from(new Set(DEFAULT_UNLOCKED.concat(parsed.unlockedFormations)))
          : base.unlockedFormations,
        unlockedBadges: Array.isArray(parsed.unlockedBadges) ? parsed.unlockedBadges : [],
        theme: parsed.theme === "dark" ? "dark" : "light",
        showLabels: parsed.showLabels !== false
      };
    } catch (e) {
      return defaultState();
    }
  }

  var state = loadState();
  var activeView = "home";
  var activeBeatIndex = -1;
  var replayTimer = null;
  var replayStep = 0;
  var currentReplay = null;
  var heroTimer = null;
  var heroIndex = 0;
  var toastTimer = null;
  var lastGlossaryTrigger = null;

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      // Ignore storage quota errors
    }
  }

  function $(id) {
    return document.getElementById(id);
  }

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // Safely escape text and replace {{key}} or {{key|label}} with glossary buttons
  function renderGlossaryText(raw) {
    var safe = escapeHtml(raw);
    return safe.replace(/\{\{([a-z0-9-]+)(?:\|([^}]+))?\}\}/gi, function (_, key, customLabel) {
      var entry = glossary[key];
      if (!entry) return customLabel || key;
      var label = escapeHtml(customLabel || entry.term);
      return '<button type="button" class="glossary-term" data-term="' + escapeHtml(key) + '">' + label + "</button>";
    });
  }

  function showToast(msg) {
    var el = $("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.remove("show");
    }, 3200);
  }

  // Theme
  function applyTheme() {
    document.documentElement.setAttribute("data-theme", state.theme);
    var isDark = state.theme === "dark";
    $("icon-moon").classList.toggle("view-hidden", isDark);
    $("icon-sun").classList.toggle("view-hidden", !isDark);
    $("btn-theme").setAttribute("aria-label", isDark ? "Switch to light theme" : "Switch to dark theme");
  }

  function toggleTheme() {
    state.theme = state.theme === "dark" ? "light" : "dark";
    applyTheme();
    saveState();
  }

  // Boards
  var heroBoard = new window.PitchBoard($("hero-pitch"), {
    formationId: HERO_ERAS[0],
    showLabels: false,
    interactive: false,
    compact: true
  });

  var episodeBoard = new window.PitchBoard($("episode-pitch"), {
    showLabels: state.showLabels,
    interactive: true,
    onToggleLabels: function (flag) {
      state.showLabels = flag;
      saveState();
    }
  });

  var cabinetBoard = new window.PitchBoard($("cabinet-pitch"), {
    showLabels: state.showLabels,
    interactive: true
  });

  // Hero era cycle
  function renderHeroEraBar() {
    var bar = $("hero-era-bar");
    bar.innerHTML = "";
    HERO_ERAS.forEach(function (id, idx) {
      var f = formations[id];
      if (!f) return;
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "era-pill" + (idx === heroIndex ? " active" : "");
      btn.textContent = id === "total-football" ? "74 Total" : (id === "4-3-3-false9" ? "False 9" : f.code);
      btn.title = f.name + " (" + f.era + ")";
      btn.addEventListener("click", function () {
        heroIndex = idx;
        setHeroFormation(idx);
        restartHeroCycle();
      });
      bar.appendChild(btn);
    });
  }

  function setHeroFormation(idx) {
    var id = HERO_ERAS[idx];
    if (!formations[id]) return;
    heroBoard.setFormation(id);
    var pills = $("hero-era-bar").querySelectorAll(".era-pill");
    pills.forEach(function (p, i) {
      p.classList.toggle("active", i === idx);
    });
  }

  function startHeroCycle() {
    stopHeroCycle();
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    heroTimer = setInterval(function () {
      if (activeView !== "home") return;
      heroIndex = (heroIndex + 1) % HERO_ERAS.length;
      setHeroFormation(heroIndex);
    }, 3400);
  }

  function stopHeroCycle() {
    if (heroTimer) {
      clearInterval(heroTimer);
      heroTimer = null;
    }
  }

  function restartHeroCycle() {
    startHeroCycle();
  }

  // Group episodes by Act
  function getActs() {
    var map = {};
    var order = [];
    episodes.forEach(function (ep, idx) {
      var key = ep.act || 1;
      if (!map[key]) {
        map[key] = { act: key, title: ep.actTitle || ("Act " + key), items: [] };
        order.push(map[key]);
      }
      map[key].items.push({ ep: ep, index: idx });
    });
    return order;
  }

  function updateProgressUI() {
    var total = episodes.length;
    var done = state.completed.filter(function (id) {
      return episodes.some(function (e) { return e.id === id; });
    }).length;
    var pct = total > 0 ? Math.round((done / total) * 100) : 0;
    $("progress-fill").style.width = pct + "%";
    $("sidebar-stats").textContent = done + " / " + total + " read \u00b7 " + state.unlockedBadges.length + " badges";
    var tp = $("ticker-progress");
    if (tp) tp.textContent = done + " / " + total + " PLAYED";

    var totalFormations = Object.keys(formations).length;
    var stats = $("hero-stats");
    stats.innerHTML =
      "<span><strong>" + done + "/" + total + "</strong> chapters read</span>" +
      "<span><strong>" + state.unlockedFormations.length + "/" + totalFormations + "</strong> shapes unlocked</span>" +
      "<span><strong>" + state.unlockedBadges.length + "</strong> badges</span>";

    var continueBtn = $("btn-continue");
    var hasProgress = state.currentEpisodeId && episodes.some(function (e) { return e.id === state.currentEpisodeId; });
    continueBtn.classList.toggle("view-hidden", !hasProgress);
  }

  function renderSidebar() {
    var nav = $("sidebar-nav");
    nav.innerHTML = "";
    var acts = getActs();
    if (acts.length === 0) {
      nav.innerHTML = '<div class="empty-note">No chapters loaded yet.</div>';
      return;
    }

    acts.forEach(function (group) {
      var wrap = document.createElement("div");
      wrap.className = "act-group";
      var h = document.createElement("h3");
      h.className = "act-heading";
      h.textContent = group.title;
      wrap.appendChild(h);

      group.items.forEach(function (item) {
        var ep = item.ep;
        var isDone = state.completed.indexOf(ep.id) !== -1;
        var isActive = activeView === "episode" && state.currentEpisodeId === ep.id;
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "nav-item" + (isDone ? " done" : "") + (isActive ? " active" : "");
        btn.innerHTML =
          '<span class="nav-status" aria-hidden="true">' +
          (isDone ? '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="3.5 8.5 6.5 11.5 12.5 4.5"/></svg>' : "") +
          "</span>" +
          '<span class="nav-text"><span class="nav-label">' + escapeHtml(ep.label) + '</span><span class="nav-title">' + escapeHtml(ep.title) + "</span></span>";
        btn.addEventListener("click", function () {
          openEpisode(ep.id);
          closeDrawer();
        });
        wrap.appendChild(btn);
      });

      nav.appendChild(wrap);
    });
  }

  function renderHomeActs() {
    var list = $("home-acts-list");
    list.innerHTML = "";
    var acts = getActs();
    if (acts.length === 0) {
      list.innerHTML = '<div class="empty-note">Add act data files under <code>src/data/</code> and rebuild to populate chapters.</div>';
      return;
    }

    acts.forEach(function (group) {
      var block = document.createElement("div");
      block.className = "act-block";
      block.setAttribute("data-act-section", String(group.act));
      var h = document.createElement("h3");
      h.className = "act-block-title";
      h.textContent = group.title;
      block.appendChild(h);

      var rows = document.createElement("div");
      rows.className = "ep-rows";
      group.items.forEach(function (item) {
        var ep = item.ep;
        var isDone = state.completed.indexOf(ep.id) !== -1;
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "ep-row";
        btn.innerHTML =
          '<span class="ep-row-label">' + escapeHtml(ep.label) + "</span>" +
          '<span class="ep-row-body"><span class="ep-row-title">' + escapeHtml(ep.title) + '</span><span class="ep-row-hook">' + escapeHtml(ep.hook || "") + "</span></span>" +
          '<span class="ep-row-meta">' + (isDone ? '<span class="done-tick">Read</span>' : "") + "<span>" + escapeHtml(ep.readMinutes ? ep.readMinutes + " min" : "") + "</span></span>";
        btn.addEventListener("click", function () {
          openEpisode(ep.id);
        });
        rows.appendChild(btn);
      });
      block.appendChild(rows);
      list.appendChild(block);
    });
  }

  // Drawer
  function openDrawer() {
    $("sidebar").classList.add("open");
    $("drawer-backdrop").classList.add("open");
    $("btn-menu").setAttribute("aria-expanded", "true");
  }

  function closeDrawer() {
    $("sidebar").classList.remove("open");
    $("drawer-backdrop").classList.remove("open");
    $("btn-menu").setAttribute("aria-expanded", "false");
  }

  // Views
  function showHome() {
    stopReplay();
    closeGlossary();
    activeView = "home";
    $("view-home").classList.remove("view-hidden");
    $("view-episode").classList.add("view-hidden");
    updateProgressUI();
    renderSidebar();
    renderHomeActs();
    startHeroCycle();
    window.scrollTo(0, 0);
  }

  function findEpisodeIndex(id) {
    for (var i = 0; i < episodes.length; i++) {
      if (episodes[i].id === id) return i;
    }
    return -1;
  }

  function openEpisode(id) {
    var idx = findEpisodeIndex(id);
    if (idx === -1) return;
    var ep = episodes[idx];

    stopHeroCycle();
    stopReplay();
    closeGlossary();

    activeView = "episode";
    state.currentEpisodeId = ep.id;
    activeBeatIndex = -1;
    saveState();

    $("view-home").classList.add("view-hidden");
    $("view-episode").classList.remove("view-hidden");

    // Meta line
    var metaParts = [ep.actTitle || ("Act " + ep.act), ep.label];
    if (ep.year) metaParts.push(ep.year);
    if (ep.readMinutes) metaParts.push(ep.readMinutes + " min read");
    $("ep-meta").textContent = metaParts.join("  \u00b7  ");
    $("ep-title").textContent = ep.title;
    $("ep-hook").textContent = ep.hook || "";

  // Initial board state
    var initFormation = ep.formationId || "2-3-5";
    episodeBoard.setShowLabels(state.showLabels);
    episodeBoard.setFormation(initFormation, { instant: true });

    // Before / After shape compare toggle
    var compareBar = $("compare-bar");
    if (ep.compareFormationId && formations[ep.compareFormationId] && formations[initFormation]) {
      var btnBefore = $("btn-compare-before");
      var btnAfter = $("btn-compare-after");
      btnBefore.textContent = "Before: " + formations[ep.compareFormationId].code;
      btnAfter.textContent = "After: " + formations[initFormation].code;
      btnBefore.classList.remove("active");
      btnAfter.classList.add("active");
      compareBar.classList.remove("view-hidden");
      btnBefore.onclick = function () {
        stopReplay();
        btnBefore.classList.add("active");
        btnAfter.classList.remove("active");
        episodeBoard.setFormation(ep.compareFormationId);
      };
      btnAfter.onclick = function () {
        stopReplay();
        btnAfter.classList.add("active");
        btnBefore.classList.remove("active");
        episodeBoard.setFormation(initFormation);
      };
    } else {
      compareBar.classList.add("view-hidden");
    }

    // Beats
    renderBeats(ep);

    // Replay
    setupReplay(ep.replay || null);

    // Puzzles
    renderPuzzles(ep);

    // Deep cut
    var dc = $("ep-deep-cut");
    if (ep.deepCut && Array.isArray(ep.deepCut.paragraphs) && ep.deepCut.paragraphs.length) {
      dc.classList.remove("view-hidden");
      dc.open = false;
      $("ep-deep-cut-title").textContent = ep.deepCut.title || "Coach's Deep Cut";
      var body = $("ep-deep-cut-body");
      body.innerHTML = ep.deepCut.paragraphs.map(function (p) {
        return "<p>" + renderGlossaryText(p) + "</p>";
      }).join("");
    } else {
      dc.classList.add("view-hidden");
    }

    // Badge earned indicator
    var badgeEl = $("ep-badge-note");
    if (ep.badge && state.unlockedBadges.indexOf(ep.badge.id) !== -1) {
      badgeEl.classList.remove("view-hidden");
      badgeEl.innerHTML =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="6"/><path d="M15.477 12.89L17 22l-5-3-5 3 1.523-9.11"/></svg>' +
        "<span><strong>Badge unlocked: " + escapeHtml(ep.badge.name) + "</strong> " + escapeHtml(ep.badge.note || "") + "</span>";
    } else {
      badgeEl.classList.add("view-hidden");
    }

    // Footer nav buttons
    var prevBtn = $("btn-prev-ep");
    prevBtn.disabled = idx === 0;
    prevBtn.onclick = function () {
      if (idx > 0) openEpisode(episodes[idx - 1].id);
    };

    var nextBtn = $("btn-complete-next");
    var isLast = idx === episodes.length - 1;
    nextBtn.textContent = isLast ? "Finish book" : "Mark complete & next";
    nextBtn.onclick = function () {
      completeEpisode(ep);
      if (isLast) {
        showHome();
      } else {
        openEpisode(episodes[idx + 1].id);
      }
    };

    updateProgressUI();
    renderSidebar();
    window.scrollTo(0, 0);
  }

  function renderBeats(ep) {
    var list = $("ep-beats");
    list.innerHTML = "";
    var beats = Array.isArray(ep.beats) ? ep.beats : [];

    beats.forEach(function (beat, idx) {
      var hasBoardAction = !!(beat.formationId || beat.arrows || beat.opponent || beat.ball);
      var item = document.createElement("div");
      item.className = "beat-item" + (hasBoardAction ? " interactive" : "");
      item.setAttribute("data-beat-index", String(idx));

      var html = "";
      if (beat.heading) {
        var chip = beat.formationId && formations[beat.formationId]
          ? '<span class="beat-board-chip">' + escapeHtml(formations[beat.formationId].code) + "</span>"
          : "";
        html += '<h2 class="beat-heading"><span>' + escapeHtml(beat.heading) + "</span>" + chip + "</h2>";
      }
      html += '<p class="beat-text">' + renderGlossaryText(beat.text || beat.body || "") + "</p>";
      if (beat.callout) {
        html += '<div class="beat-callout">' + escapeHtml(beat.callout) + "</div>";
      }
      item.innerHTML = html;

      if (hasBoardAction) {
        item.setAttribute("role", "button");
        item.setAttribute("tabindex", "0");
        var activate = function (e) {
          if (e && e.target && e.target.closest(".glossary-term")) return;
          focusBeat(ep, idx);
        };
        item.addEventListener("click", activate);
        item.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") {
            if (e.target && e.target.closest(".glossary-term")) return;
            e.preventDefault();
            activate(e);
          }
        });
      }

      list.appendChild(item);
    });
  }

  function focusBeat(ep, idx) {
    var beat = ep.beats && ep.beats[idx];
    if (!beat) return;
    stopReplay();
    activeBeatIndex = idx;

    var nodes = $("ep-beats").querySelectorAll(".beat-item");
    nodes.forEach(function (n, i) {
      n.classList.toggle("active", i === idx);
    });

    episodeBoard.setFormation(beat.formationId || ep.formationId || "2-3-5", {
      arrows: beat.arrows || [],
      opponent: beat.opponent || [],
      ball: beat.ball || null
    });
  }

  // Replay controller
  function setupReplay(replay) {
    var strip = $("replay-strip");
    if (!replay || !Array.isArray(replay.steps) || replay.steps.length === 0) {
      currentReplay = null;
      strip.classList.add("view-hidden");
      return;
    }

    currentReplay = replay;
    replayStep = 0;
    strip.classList.remove("view-hidden");
    $("replay-title").textContent = replay.title || "Match replay";
    renderReplayStep(false);
  }

  function renderReplayStep(applyToBoard) {
    if (!currentReplay) return;
    var steps = currentReplay.steps;
    var step = steps[replayStep];
    $("replay-counter").textContent = (replayStep + 1) + " / " + steps.length;
    $("replay-step-label").textContent = step.label || "";
    $("replay-caption").textContent = step.caption || step.note || currentReplay.caption || currentReplay.summary || "";
    $("replay-prev").disabled = replayStep === 0;
    $("replay-next").disabled = replayStep === steps.length - 1;

    if (applyToBoard) {
      // Clear active beat highlight when driving replay
      $("ep-beats").querySelectorAll(".beat-item.active").forEach(function (n) {
        n.classList.remove("active");
      });
      var homeMoves = step.home || null;
      if (!homeMoves && step.move && typeof step.move === "object") {
        homeMoves = Object.keys(step.move).map(function (pid) {
          var pt = step.move[pid];
          return Array.isArray(pt) ? { id: pid, x: pt[0], y: pt[1] } : Object.assign({ id: pid }, pt);
        });
      }
      var oppList = step.opponent || step.away || [];
      episodeBoard.setFormation(step.formationId || currentReplay.formationId || "2-3-5", {
        home: homeMoves,
        opponent: oppList,
        ball: step.ball || null,
        arrows: step.arrows || []
      });
    }
  }

  function stopReplay() {
    if (replayTimer) {
      clearInterval(replayTimer);
      replayTimer = null;
    }
    $("replay-play").classList.remove("play-active");
    $("replay-icon-play").classList.remove("view-hidden");
    $("replay-icon-pause").classList.add("view-hidden");
    $("replay-play-label").textContent = "Play";
  }

  function toggleReplayPlay() {
    if (!currentReplay) return;
    if (replayTimer) {
      stopReplay();
      return;
    }
    if (replayStep >= currentReplay.steps.length - 1) {
      replayStep = 0;
    }
    renderReplayStep(true);
    $("replay-play").classList.add("play-active");
    $("replay-icon-play").classList.add("view-hidden");
    $("replay-icon-pause").classList.remove("view-hidden");
    $("replay-play-label").textContent = "Pause";

    replayTimer = setInterval(function () {
      if (!currentReplay || replayStep >= currentReplay.steps.length - 1) {
        stopReplay();
        return;
      }
      replayStep++;
      renderReplayStep(true);
    }, 2400);
  }

  // Puzzles
  function renderPuzzles(ep) {
    var wrap = $("ep-puzzles-wrap");
    var container = $("ep-puzzles");
    var puzzles = Array.isArray(ep.puzzles) ? ep.puzzles : [];
    if (puzzles.length === 0) {
      wrap.classList.add("view-hidden");
      return;
    }

    wrap.classList.remove("view-hidden");
    container.innerHTML = "";

    puzzles.forEach(function (pz) {
      var card = document.createElement("div");
      card.className = "puzzle-card";

      var prompt = document.createElement("p");
      prompt.className = "puzzle-prompt";
      prompt.innerHTML = renderGlossaryText(pz.prompt);
      card.appendChild(prompt);

      var optsWrap = document.createElement("div");
      optsWrap.className = "puzzle-options";
      var feedback = document.createElement("div");
      feedback.className = "puzzle-feedback view-hidden";

      var savedIdx = state.solvedPuzzles[pz.id];

      function applyChoice(optIdx) {
        var opt = pz.options[optIdx];
        if (!opt) return;
        optsWrap.querySelectorAll(".puzzle-opt").forEach(function (btn, i) {
          btn.classList.remove("correct", "wrong");
          if (i === optIdx) {
            btn.classList.add(opt.correct ? "correct" : "wrong");
          }
        });
        feedback.classList.remove("view-hidden", "is-correct", "is-wrong");
        feedback.classList.add(opt.correct ? "is-correct" : "is-wrong");
        feedback.innerHTML = renderGlossaryText(opt.feedback || (opt.correct ? "Spot on." : "Try another angle."));

        if (pz.formationId) {
          stopReplay();
          episodeBoard.setFormation(pz.formationId, {
            opponent: pz.opponent || [],
            arrows: pz.arrows || []
          });
        }
      }

      pz.options.forEach(function (opt, i) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "puzzle-opt";
        btn.textContent = opt.label;
        btn.addEventListener("click", function () {
          state.solvedPuzzles[pz.id] = i;
          saveState();
          applyChoice(i);
        });
        optsWrap.appendChild(btn);
      });

      card.appendChild(optsWrap);
      card.appendChild(feedback);
      container.appendChild(card);

      if (typeof savedIdx === "number") {
        applyChoice(savedIdx);
      }
    });
  }

  function completeEpisode(ep) {
    var notes = [];
    if (state.completed.indexOf(ep.id) === -1) {
      state.completed.push(ep.id);
    }
    if (ep.unlockFormation && formations[ep.unlockFormation] && state.unlockedFormations.indexOf(ep.unlockFormation) === -1) {
      state.unlockedFormations.push(ep.unlockFormation);
      notes.push("Unlocked " + formations[ep.unlockFormation].name);
    }
    if (ep.badge && ep.badge.id && state.unlockedBadges.indexOf(ep.badge.id) === -1) {
      state.unlockedBadges.push(ep.badge.id);
      notes.push("Badge: " + ep.badge.name);
    }
    saveState();
    updateProgressUI();
    if (notes.length > 0) {
      showToast(notes.join("  \u00b7  "));
    }
  }

  // Formation Cabinet modal
  function openCabinet() {
    closeGlossary();
    var grid = $("cabinet-grid");
    var detail = $("cabinet-detail");
    grid.innerHTML = "";
    detail.classList.add("hidden");

    var firstUnlocked = null;
    Object.keys(formations).forEach(function (id) {
      var f = formations[id];
      var unlocked = state.unlockedFormations.indexOf(id) !== -1;
      if (unlocked && !firstUnlocked) firstUnlocked = id;

      var card = document.createElement("button");
      card.type = "button";
      card.className = "cab-card" + (unlocked ? "" : " locked");
      card.disabled = !unlocked;
      card.setAttribute("data-fid", id);
      card.innerHTML =
        '<span class="cab-code">' + (unlocked ? escapeHtml(f.code) : "Locked") + "</span>" +
        '<span class="cab-name">' + (unlocked ? escapeHtml(f.name) : "Keep reading to unlock") + "</span>" +
        '<span class="cab-era">' + escapeHtml(f.era) + "</span>";
      if (unlocked) {
        card.addEventListener("click", function () {
          inspectFormation(id);
        });
      }
      grid.appendChild(card);
    });

    $("modal-cabinet").classList.remove("hidden");
    if (firstUnlocked) {
      inspectFormation(firstUnlocked);
    }
  }

  function inspectFormation(id) {
    var f = formations[id];
    if (!f) return;
    $("cabinet-detail").classList.remove("hidden");
    cabinetBoard.setShowLabels(state.showLabels);
    cabinetBoard.setFormation(id, { instant: true });
    $("cabinet-info").innerHTML =
      "<h3>" + escapeHtml(f.name) + " (" + escapeHtml(f.code) + ")</h3>" +
      "<p><strong>Era:</strong> " + escapeHtml(f.era) + "</p>" +
      "<p>" + escapeHtml(f.summary) + "</p>" +
      "<p><strong>Strength:</strong> " + escapeHtml(f.pros) + "</p>" +
      "<p><strong>Weakness:</strong> " + escapeHtml(f.cons) + "</p>" +
      (f.unlockNote ? "<p><strong>In history:</strong> " + escapeHtml(f.unlockNote) + "</p>" : "");

    $("cabinet-grid").querySelectorAll(".cab-card").forEach(function (c) {
      c.classList.toggle("selected", c.getAttribute("data-fid") === id);
    });
  }

  function closeModal(id) {
    $(id).classList.add("hidden");
  }

  // Glossary popover
  function openGlossary(termKey, triggerEl) {
    var entry = glossary[termKey];
    if (!entry) return;
    lastGlossaryTrigger = triggerEl;
    $("gp-term").textContent = entry.term;
    $("gp-short").textContent = entry.short;
    $("gp-detail").textContent = entry.detail;

    var pop = $("glossary-popover");
    pop.classList.remove("hidden");

    var rect = triggerEl.getBoundingClientRect();
    var popRect = pop.getBoundingClientRect();
    var top = rect.bottom + 8;
    var left = rect.left;

    if (left + popRect.width > window.innerWidth - 12) {
      left = window.innerWidth - popRect.width - 12;
    }
    if (left < 12) left = 12;
    if (top + popRect.height > window.innerHeight - 12) {
      top = Math.max(12, rect.top - popRect.height - 8);
    }

    pop.style.top = top + "px";
    pop.style.left = left + "px";
  }

  function closeGlossary() {
    var pop = $("glossary-popover");
    pop.classList.add("hidden");
    lastGlossaryTrigger = null;
  }

  // Event bindings
  $("btn-home").addEventListener("click", showHome);
  $("btn-menu").addEventListener("click", openDrawer);
  $("btn-close-drawer").addEventListener("click", closeDrawer);
  $("drawer-backdrop").addEventListener("click", closeDrawer);
  $("btn-theme").addEventListener("click", toggleTheme);
  $("btn-cabinet").addEventListener("click", openCabinet);
  $("btn-reset").addEventListener("click", function () {
    closeGlossary();
    $("modal-reset").classList.remove("hidden");
  });
  $("btn-confirm-reset").addEventListener("click", function () {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (e) {}
    state = defaultState();
    activeBeatIndex = -1;
    currentReplay = null;
    replayStep = 0;
    heroIndex = 0;
    episodeBoard.selectPlayer(null);
    cabinetBoard.selectPlayer(null);
    episodeBoard.setShowLabels(state.showLabels);
    cabinetBoard.setShowLabels(state.showLabels);
    setHeroFormation(0);
    closeDrawer();
    applyTheme();
    closeModal("modal-reset");
    showHome();
    showToast("All progress cleared.");
  });

  $("btn-start").addEventListener("click", function () {
    if (episodes.length > 0) openEpisode(episodes[0].id);
  });
  $("btn-continue").addEventListener("click", function () {
    if (state.currentEpisodeId) openEpisode(state.currentEpisodeId);
  });

  $("btn-toggle-board").addEventListener("click", function () {
    var box = $("episode-board-box");
    var collapsed = box.classList.toggle("collapsed");
    this.textContent = collapsed ? "Show board" : "Hide board";
    this.setAttribute("aria-expanded", String(!collapsed));
  });

  $("replay-prev").addEventListener("click", function () {
    if (!currentReplay || replayStep <= 0) return;
    stopReplay();
    replayStep--;
    renderReplayStep(true);
  });
  $("replay-next").addEventListener("click", function () {
    if (!currentReplay || replayStep >= currentReplay.steps.length - 1) return;
    stopReplay();
    replayStep++;
    renderReplayStep(true);
  });
  $("replay-play").addEventListener("click", toggleReplayPlay);

  $("gp-close").addEventListener("click", closeGlossary);

  // Delegated close for modal buttons and backdrop click
  document.querySelectorAll("[data-close-modal]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      closeModal(btn.getAttribute("data-close-modal"));
    });
  });

  document.querySelectorAll(".modal-backdrop").forEach(function (backdrop) {
    backdrop.addEventListener("click", function (e) {
      if (e.target === backdrop) closeModal(backdrop.id);
    });
  });

  // Delegated glossary clicks
  document.addEventListener("click", function (e) {
    var trigger = e.target.closest(".glossary-term");
    if (trigger) {
      e.preventDefault();
      e.stopPropagation();
      var key = trigger.getAttribute("data-term");
      if (!$("glossary-popover").classList.contains("hidden") && lastGlossaryTrigger === trigger) {
        closeGlossary();
      } else {
        openGlossary(key, trigger);
      }
      return;
    }
    if (!e.target.closest("#glossary-popover")) {
      closeGlossary();
    }
  });

  // Keyboard shortcuts
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      closeGlossary();
      closeDrawer();
      closeModal("modal-cabinet");
      closeModal("modal-reset");
      return;
    }

    var tag = e.target && e.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || tag === "BUTTON") return;
    if (e.target && e.target.closest && (e.target.closest(".pb-token") || e.target.closest(".replay-controls"))) return;
    if (!$("modal-cabinet").classList.contains("hidden") || !$("modal-reset").classList.contains("hidden")) return;

    if (activeView === "episode" && episodes.length > 0) {
      var idx = findEpisodeIndex(state.currentEpisodeId);
      if (e.key === "ArrowLeft" && idx > 0) {
        openEpisode(episodes[idx - 1].id);
      } else if (e.key === "ArrowRight" && idx !== -1 && idx < episodes.length - 1) {
        openEpisode(episodes[idx + 1].id);
      }
    }
  });

  document.querySelectorAll("[data-jump-act]").forEach(function (tile) {
    tile.addEventListener("click", function () {
      var actNum = tile.getAttribute("data-jump-act");
      var target = document.querySelector('[data-act-section="' + actNum + '"]');
      if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });

  // Init
  applyTheme();
  renderHeroEraBar();
  showHome();
})();
