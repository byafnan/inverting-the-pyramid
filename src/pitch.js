// Interactive SVG pitch board on a 100 x 68 coordinate system.
// Home attacks left to right. Away tokens render in crimson.
(function () {
  var SVG_NS = "http://www.w3.org/2000/svg";
  var ARROW_COLORS = {
    gold: "#e0ad48",
    white: "#f6f1e6",
    red: "#d95a4e"
  };

  function el(tag, attrs, parent) {
    var node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (var k in attrs) {
        if (attrs.hasOwnProperty(k)) {
          node.setAttribute(k, String(attrs[k]));
        }
      }
    }
    if (parent) parent.appendChild(node);
    return node;
  }

  function makeSvgPitch(instanceId) {
    var svg = el("svg", {
      viewBox: "-3 -3 106 74",
      class: "pb-svg",
      role: "img",
      "aria-label": "Football pitch tactical board"
    });

    var defs = el("defs", null, svg);

    // Arrowhead markers
    ["gold", "white", "red"].forEach(function (name) {
      var marker = el("marker", {
        id: "pb-arrow-" + name + "-" + instanceId,
        viewBox: "0 0 10 10",
        refX: "8",
        refY: "5",
        markerWidth: "4.2",
        markerHeight: "4.2",
        orient: "auto-start-reverse"
      }, defs);
      el("path", {
        d: "M 0 1.2 L 9 5 L 0 8.8 z",
        fill: ARROW_COLORS[name]
      }, marker);
    });

    // Subtle chalk-dust texture pattern for turf depth
    var pattern = el("pattern", {
      id: "pb-turf-grain-" + instanceId,
      width: "12",
      height: "12",
      patternUnits: "userSpaceOnUse"
    }, defs);
    el("circle", { cx: "2", cy: "3", r: "0.22", fill: "rgba(255,255,255,0.035)" }, pattern);
    el("circle", { cx: "8", cy: "7", r: "0.2", fill: "rgba(0,0,0,0.05)" }, pattern);
    el("circle", { cx: "5", cy: "10", r: "0.18", fill: "rgba(255,255,255,0.028)" }, pattern);
    el("circle", { cx: "10", cy: "2", r: "0.16", fill: "rgba(0,0,0,0.04)" }, pattern);

    // Turf apron and mown stripes
    el("rect", { x: "-3", y: "-3", width: "106", height: "74", rx: "1.6", class: "pb-apron" }, svg);

    var stripes = el("g", { class: "pb-stripes" }, svg);
    var stripeCount = 10;
    var stripeW = 100 / stripeCount;
    for (var i = 0; i < stripeCount; i++) {
      el("rect", {
        x: i * stripeW,
        y: 0,
        width: stripeW,
        height: 68,
        class: i % 2 === 0 ? "pb-turf-a" : "pb-turf-b"
      }, stripes);
    }
    el("rect", {
      x: 0,
      y: 0,
      width: 100,
      height: 68,
      fill: "url(#pb-turf-grain-" + instanceId + ")"
    }, svg);

    // Pitch chalk lines
    var lines = el("g", { class: "pb-lines", fill: "none", "stroke-width": "0.52", "stroke-linecap": "round" }, svg);

    // Outer boundary
    el("rect", { x: 0, y: 0, width: 100, height: 68 }, lines);
    // Halfway line
    el("line", { x1: 50, y1: 0, x2: 50, y2: 68 }, lines);
    // Centre circle and spot
    el("circle", { cx: 50, cy: 34, r: 9.15 }, lines);
    el("circle", { cx: 50, cy: 34, r: 0.55, class: "pb-spot" }, lines);

    // Left goal & boxes
    el("rect", { x: -2, y: 30.34, width: 2, height: 7.32, class: "pb-goal" }, lines);
    el("rect", { x: 0, y: 13.84, width: 16.5, height: 40.32 }, lines);
    el("rect", { x: 0, y: 24.84, width: 5.5, height: 18.32 }, lines);
    el("circle", { cx: 11, cy: 34, r: 0.5, class: "pb-spot" }, lines);
    el("path", { d: "M 16.5 26.7 A 9.15 9.15 0 0 1 16.5 41.3" }, lines);

    // Right goal & boxes
    el("rect", { x: 100, y: 30.34, width: 2, height: 7.32, class: "pb-goal" }, lines);
    el("rect", { x: 83.5, y: 13.84, width: 16.5, height: 40.32 }, lines);
    el("rect", { x: 94.5, y: 24.84, width: 5.5, height: 18.32 }, lines);
    el("circle", { cx: 89, cy: 34, r: 0.5, class: "pb-spot" }, lines);
    el("path", { d: "M 83.5 26.7 A 9.15 9.15 0 0 0 83.5 41.3" }, lines);

    // Corner arcs
    el("path", { d: "M 0 1.8 A 1.8 1.8 0 0 0 1.8 0" }, lines);
    el("path", { d: "M 98.2 0 A 1.8 1.8 0 0 0 100 1.8" }, lines);
    el("path", { d: "M 0 66.2 A 1.8 1.8 0 0 1 1.8 68" }, lines);
    el("path", { d: "M 98.2 68 A 1.8 1.8 0 0 1 100 66.2" }, lines);

    // Direction cue on bottom apron
    var dir = el("text", {
      x: 50,
      y: 70.35,
      class: "pb-attack-cue",
      "text-anchor": "middle"
    }, svg);
    dir.textContent = "ATTACK DIRECTION  \u2192";

    // Positional play 5-corridor overlay (toggled by Zones button)
    var zonesLayer = el("g", { class: "pb-zones-layer" }, svg);
    var zoneY = [0, 13.84, 24.84, 43.16, 54.16, 68];
    var zoneLabels = ["WIDE", "HALF-SPACE", "CENTRE", "HALF-SPACE", "WIDE"];
    for (var z = 1; z < zoneY.length - 1; z++) {
      el("line", { x1: 0, y1: zoneY[z], x2: 100, y2: zoneY[z], class: "pb-zone-line" }, zonesLayer);
    }
    for (var zl = 0; zl < zoneLabels.length; zl++) {
      var midY = (zoneY[zl] + zoneY[zl + 1]) / 2 + 0.7;
      var zt = el("text", { x: 50, y: midY, "text-anchor": "middle", class: "pb-zone-label" }, zonesLayer);
      zt.textContent = zoneLabels[zl];
    }

    // Layers
    var arrowLayer = el("g", { class: "pb-arrows" }, svg);
    var awayLayer = el("g", { class: "pb-away-layer" }, svg);
    var homeLayer = el("g", { class: "pb-home-layer" }, svg);
    var ballLayer = el("g", { class: "pb-ball-layer" }, svg);

    return {
      svg: svg,
      arrowLayer: arrowLayer,
      awayLayer: awayLayer,
      homeLayer: homeLayer,
      ballLayer: ballLayer
    };
  }

  var nextId = 1;

  function PitchBoard(container, opts) {
    this.container = container;
    this.opts = opts || {};
    this.instanceId = nextId++;
    this.showLabels = this.opts.showLabels !== false;
    this.interactive = this.opts.interactive !== false;
    this.compact = !!this.opts.compact;
    this.currentFormation = null;
    this.selectedPlayerId = null;
    this.homePool = [];
    this.awayPool = [];
    this.ballNode = null;
    this.slotAssignments = {}; // playerId -> pool index
    this.onToggleLabels = this.opts.onToggleLabels || null;

    this._buildDOM();
    if (this.opts.formationId) {
      this.setFormation(this.opts.formationId, {
        instant: true,
        arrows: this.opts.arrows,
        opponent: this.opts.opponent,
        ball: this.opts.ball
      });
    }
  }

  PitchBoard.prototype._buildDOM = function () {
    this.container.innerHTML = "";
    this.container.classList.add("pb-root");
    if (this.compact) this.container.classList.add("pb-compact");

    if (this.opts.showToolbar !== false) {
      var bar = document.createElement("div");
      bar.className = "pb-toolbar";

      var meta = document.createElement("div");
      meta.className = "pb-meta";
      this.codeEl = document.createElement("span");
      this.codeEl.className = "pb-code";
      this.nameEl = document.createElement("span");
      this.nameEl.className = "pb-name";
      this.eraEl = document.createElement("span");
      this.eraEl.className = "pb-era";
      meta.appendChild(this.codeEl);
      meta.appendChild(this.nameEl);
      meta.appendChild(this.eraEl);

      var actions = document.createElement("div");
      actions.className = "pb-toolbar-actions";
      var self = this;
      this.resetShapeBtn = document.createElement("button");
      this.resetShapeBtn.type = "button";
      this.resetShapeBtn.className = "pb-toggle-btn pb-reset-btn view-hidden";
      this.resetShapeBtn.textContent = "Reset shape";
      this.resetShapeBtn.addEventListener("click", function () {
        self.resetCustomPositions();
      });
      actions.appendChild(this.resetShapeBtn);

      this.labelBtn = document.createElement("button");
      this.labelBtn.type = "button";
      this.labelBtn.className = "pb-toggle-btn";
      this.labelBtn.setAttribute("aria-pressed", String(this.showLabels));
      this.labelBtn.textContent = this.showLabels ? "Labels: On" : "Labels: Off";
      this.labelBtn.addEventListener("click", function () {
        self.setShowLabels(!self.showLabels);
        if (self.onToggleLabels) self.onToggleLabels(self.showLabels);
      });
      actions.appendChild(this.labelBtn);

      this.showZones = false;
      this.zonesBtn = document.createElement("button");
      this.zonesBtn.type = "button";
      this.zonesBtn.className = "pb-toggle-btn";
      this.zonesBtn.setAttribute("aria-pressed", "false");
      this.zonesBtn.textContent = "Zones: Off";
      this.zonesBtn.addEventListener("click", function () {
        self.showZones = !self.showZones;
        self.svg.classList.toggle("pb-zones-on", self.showZones);
        self.zonesBtn.setAttribute("aria-pressed", String(self.showZones));
        self.zonesBtn.textContent = self.showZones ? "Zones: On" : "Zones: Off";
      });
      actions.appendChild(this.zonesBtn);

      bar.appendChild(meta);
      bar.appendChild(actions);
      this.container.appendChild(bar);
    }

    var stage = document.createElement("div");
    stage.className = "pb-stage";
    var built = makeSvgPitch(this.instanceId);
    this.svg = built.svg;
    this.arrowLayer = built.arrowLayer;
    this.awayLayer = built.awayLayer;
    this.homeLayer = built.homeLayer;
    this.ballLayer = built.ballLayer;
    stage.appendChild(this.svg);
    this.container.appendChild(stage);

    if (this.opts.showCaption !== false) {
      this.captionEl = document.createElement("div");
      this.captionEl.className = "pb-caption";
      this.captionEl.setAttribute("aria-live", "polite");
      this.container.appendChild(this.captionEl);
    }

    this._initHomePool();
    this._initBall();
    this._syncLabelVisibility();
  };

  PitchBoard.prototype._initHomePool = function () {
    var self = this;
    for (var i = 0; i < 11; i++) {
      var g = el("g", { class: "pb-token pb-home", tabindex: this.interactive ? "0" : "-1", role: this.interactive ? "button" : "presentation", "aria-pressed": "false" }, this.homeLayer);
      if (this.interactive) {
        el("circle", { cx: 0, cy: 0, r: 4.2, fill: "transparent", class: "pb-hit" }, g);
      }
      el("circle", { cx: 0, cy: 0, r: 3.3, class: "pb-ring" }, g);
      el("circle", { cx: 0, cy: 0, r: 2.55, class: "pb-disc" }, g);
      var roleText = el("text", { x: 0, y: 0.72, "text-anchor": "middle", class: "pb-role" }, g);
      var nameText = el("text", { x: 0, y: 4.95, "text-anchor": "middle", class: "pb-sublabel" }, g);
      g.style.transform = "translate(50px, 34px)";
      g.style.opacity = "0";

      (function (slotIndex, node) {
        if (!self.interactive) return;
        var select = function () {
          var pid = node.getAttribute("data-pid");
          if (!pid) return;
          self.selectPlayer(self.selectedPlayerId === pid ? null : pid);
        };

        var dragging = false;
        var moved = false;
        var startClientX = 0;
        var startClientY = 0;
        var pointerId = null;

        node.addEventListener("pointerdown", function (e) {
          if (e.button !== 0 && e.pointerType === "mouse") return;
          var pid = node.getAttribute("data-pid");
          if (!pid) return;
          dragging = true;
          moved = false;
          pointerId = e.pointerId;
          startClientX = e.clientX;
          startClientY = e.clientY;
          try { node.setPointerCapture(pointerId); } catch (err) {}
        });

        node.addEventListener("pointermove", function (e) {
          if (!dragging || e.pointerId !== pointerId) return;
          var dist = Math.hypot(e.clientX - startClientX, e.clientY - startClientY);
          if (!moved && dist < 5) return;
          moved = true;
          var pt = self._clientToPitch(e.clientX, e.clientY);
          if (!pt) return;
          var slot = self.homePool[slotIndex];
          slot.x = pt.x;
          slot.y = pt.y;
          node.classList.add("pb-dragging");
          self._setNodePos(node, pt.x, pt.y, true);
          if (self.currentPlayers) {
            var p = self.currentPlayers.find(function (item) { return item.id === slot.pid; });
            if (p) { p.x = pt.x; p.y = pt.y; }
          }
          self.hasCustomMove = true;
          self.arrowLayer.innerHTML = "";
          if (self.resetShapeBtn) self.resetShapeBtn.classList.remove("view-hidden");
        });

        var endDrag = function (e) {
          if (!dragging) return;
          dragging = false;
          node.classList.remove("pb-dragging");
          if (pointerId !== null) {
            try { node.releasePointerCapture(pointerId); } catch (err) {}
            pointerId = null;
          }
          if (!moved) {
            select();
          } else {
            var pid = node.getAttribute("data-pid");
            if (pid) self.selectPlayer(pid);
          }
        };

        node.addEventListener("pointerup", endDrag);
        node.addEventListener("pointercancel", endDrag);
        node.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            select();
          }
        });
      })(i, g);

      this.homePool.push({ g: g, roleText: roleText, nameText: nameText, pid: null, data: null });
    }
  };

  PitchBoard.prototype._initBall = function () {
    var g = el("g", { class: "pb-ball" }, this.ballLayer);
    el("circle", { cx: 0, cy: 0, r: 1.35, class: "pb-ball-body" }, g);
    el("circle", { cx: -0.25, cy: -0.2, r: 0.42, class: "pb-ball-seam" }, g);
    el("circle", { cx: 0.45, cy: 0.35, r: 0.3, class: "pb-ball-seam" }, g);
    g.style.opacity = "0";
    g.style.transform = "translate(50px, 34px)";
    this.ballNode = g;
  };

  PitchBoard.prototype._syncLabelVisibility = function () {
    this.svg.classList.toggle("pb-labels-hidden", !this.showLabels);
    if (this.labelBtn) {
      this.labelBtn.setAttribute("aria-pressed", String(this.showLabels));
      this.labelBtn.textContent = this.showLabels ? "Labels: On" : "Labels: Off";
    }
  };

  PitchBoard.prototype.setShowLabels = function (flag) {
    this.showLabels = !!flag;
    this._syncLabelVisibility();
  };

  PitchBoard.prototype._setNodePos = function (node, x, y, instant) {
    if (instant) {
      var prev = node.style.transition;
      node.style.transition = "none";
      node.style.transform = "translate(" + x + "px, " + y + "px)";
      void node.getBoundingClientRect();
      node.style.transition = prev;
    } else {
      node.style.transform = "translate(" + x + "px, " + y + "px)";
    }
  };

  PitchBoard.prototype._assignSlots = function (players) {
    var used = {};
    var nextAssign = {};
    var result = new Array(players.length);

    // Keep matching player IDs on their existing slot for smooth morphing
    for (var i = 0; i < players.length; i++) {
      var p = players[i];
      if (typeof this.slotAssignments[p.id] === "number" && !used[this.slotAssignments[p.id]]) {
        var idx = this.slotAssignments[p.id];
        used[idx] = true;
        nextAssign[p.id] = idx;
        result[i] = idx;
      }
    }

    // Assign remaining players to closest free slot by squared distance
    for (var j = 0; j < players.length; j++) {
      if (typeof result[j] === "number") continue;
      var px = players[j].x;
      var py = players[j].y;
      var bestIdx = -1;
      var bestDist = Infinity;
      for (var s = 0; s < this.homePool.length; s++) {
        if (used[s]) continue;
        var slot = this.homePool[s];
        var sx = typeof slot.x === "number" ? slot.x : 50;
        var sy = typeof slot.y === "number" ? slot.y : 34;
        var dx = px - sx;
        var dy = py - sy;
        var dist = dx * dx + dy * dy;
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = s;
        }
      }
      used[bestIdx] = true;
      nextAssign[players[j].id] = bestIdx;
      result[j] = bestIdx;
    }

    this.slotAssignments = nextAssign;
    return result;
  };

  PitchBoard.prototype._clientToPitch = function (clientX, clientY) {
    var rect = this.svg.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    var x = ((clientX - rect.left) / rect.width) * 106 - 3;
    var y = ((clientY - rect.top) / rect.height) * 74 - 3;
    return {
      x: Math.max(3, Math.min(97, Number(x.toFixed(1)))),
      y: Math.max(3, Math.min(65, Number(y.toFixed(1))))
    };
  };

  PitchBoard.prototype.resetCustomPositions = function () {
    if (!this.currentFormation) return;
    this.hasCustomMove = false;
    if (this.resetShapeBtn) this.resetShapeBtn.classList.add("view-hidden");
    this.setFormation(this.currentFormation.id, this.lastOpts || {});
  };

  PitchBoard.prototype.setFormation = function (formationId, opts) {
    opts = opts || {};
    var f = window.FORMATIONS && window.FORMATIONS[formationId];
    if (!f) return;

    this.lastOpts = opts;
    this.hasCustomMove = false;
    if (this.resetShapeBtn) this.resetShapeBtn.classList.add("view-hidden");
    this.currentFormation = f;
    if (this.codeEl) this.codeEl.textContent = f.code;
    if (this.nameEl) this.nameEl.textContent = f.name;
    if (this.eraEl) this.eraEl.textContent = f.era;

    var overrides = {};
    if (Array.isArray(opts.home)) {
      opts.home.forEach(function (ov) {
        overrides[ov.id] = ov;
      });
    }

    var players = f.players.map(function (p) {
      var ov = overrides[p.id];
      return {
        id: p.id,
        role: (ov && ov.role) || p.role,
        label: (ov && ov.label) || p.label,
        duty: (ov && ov.duty) || p.duty,
        x: ov && typeof ov.x === "number" ? ov.x : p.x,
        y: ov && typeof ov.y === "number" ? ov.y : p.y
      };
    });

    this.currentPlayers = players;
    var slots = this._assignSlots(players);
    var activeSlots = {};

    for (var i = 0; i < players.length; i++) {
      var p = players[i];
      var slotIdx = slots[i];
      activeSlots[slotIdx] = true;
      var slot = this.homePool[slotIdx];
      slot.pid = p.id;
      slot.data = p;
      slot.x = p.x;
      slot.y = p.y;
      slot.g.setAttribute("data-pid", p.id);
      slot.g.setAttribute("aria-label", p.label + " (" + p.role + "): " + p.duty);
      if (this.interactive) {
        slot.g.setAttribute("tabindex", "0");
        slot.g.removeAttribute("aria-hidden");
      }
      slot.g.classList.toggle("pb-gk", p.role === "GK");
      slot.roleText.textContent = p.role.length > 4 ? p.role.slice(0, 4) : p.role;
      slot.nameText.textContent = p.label;
      // Flip sublabel above disc if another teammate sits close below
      var crowdedBelow = players.some(function (other) {
        return other.id !== p.id && Math.abs(other.x - p.x) < 9 && other.y > p.y && (other.y - p.y) < 7.8;
      });
      slot.nameText.setAttribute("y", crowdedBelow ? "-3.7" : "4.95");
      slot.g.style.opacity = "1";
      this._setNodePos(slot.g, p.x, p.y, !!opts.instant);
    }

    for (var s = 0; s < this.homePool.length; s++) {
      if (!activeSlots[s]) {
        this.homePool[s].g.style.opacity = "0";
        this.homePool[s].g.setAttribute("tabindex", "-1");
        this.homePool[s].g.setAttribute("aria-hidden", "true");
        this.homePool[s].pid = null;
        this.homePool[s].data = null;
      }
    }

    this.setArrows(opts.arrows || []);
    this.setOpponent(opts.opponent || [], !!opts.instant);
    this.setBall(opts.ball || null, !!opts.instant);

    if (this.selectedPlayerId && !players.some(function (p) { return p.id === this.selectedPlayerId; }, this)) {
      this.selectedPlayerId = null;
    }
    this._syncSelection();
    this._updateCaption();
  };

  PitchBoard.prototype.setArrows = function (arrows) {
    this.arrowLayer.innerHTML = "";
    if (!Array.isArray(arrows)) return;
    var self = this;
    arrows.forEach(function (a) {
      if (!a || !a.from || !a.to) return;
      var x1 = a.from[0], y1 = a.from[1];
      var x2 = a.to[0], y2 = a.to[1];
      var dx = x2 - x1, dy = y2 - y1;
      var len = Math.hypot(dx, dy);
      if (len < 0.5) return;
      // Trim arrow endpoints so arrowheads sit cleanly outside player discs
      var startTrim = len > 7 ? 2.6 : 0;
      var endTrim = len > 7 ? 3.1 : 0;
      var ux = dx / len, uy = dy / len;
      var colorName = a.color && ARROW_COLORS[a.color] ? a.color : "gold";
      var isDashed = a.style === "dashed";
      if (!a.color && a.kind) {
        if (a.kind === "pass") { colorName = "white"; isDashed = false; }
        else if (a.kind === "run") { colorName = "gold"; isDashed = true; }
        else if (a.kind === "press") { colorName = "red"; isDashed = true; }
      }
      var tx1 = x1 + ux * startTrim;
      var ty1 = y1 + uy * startTrim;
      var tx2 = x2 - ux * endTrim;
      var ty2 = y2 - uy * endTrim;
      var commonAttrs = {
        stroke: ARROW_COLORS[colorName],
        "stroke-width": isDashed ? "0.8" : "0.88",
        "stroke-linecap": "round",
        fill: "none",
        "marker-end": "url(#pb-arrow-" + colorName + "-" + self.instanceId + ")",
        class: "pb-arrow-line"
      };
      if (isDashed) {
        commonAttrs["stroke-dasharray"] = "2.1 1.5";
      }
      if (typeof a.curve === "number" && a.curve !== 0) {
        // Quadratic Bezier arc perpendicular to arrow direction
        var cx = (tx1 + tx2) / 2 - uy * a.curve;
        var cy = (ty1 + ty2) / 2 + ux * a.curve;
        commonAttrs.d = "M " + tx1.toFixed(2) + " " + ty1.toFixed(2) + " Q " + cx.toFixed(2) + " " + cy.toFixed(2) + " " + tx2.toFixed(2) + " " + ty2.toFixed(2);
        el("path", commonAttrs, self.arrowLayer);
      } else {
        commonAttrs.x1 = tx1.toFixed(2);
        commonAttrs.y1 = ty1.toFixed(2);
        commonAttrs.x2 = tx2.toFixed(2);
        commonAttrs.y2 = ty2.toFixed(2);
        el("line", commonAttrs, self.arrowLayer);
      }
    });
  };

  PitchBoard.prototype.setOpponent = function (opponents, instant) {
    opponents = Array.isArray(opponents) ? opponents : [];
    while (this.awayPool.length < opponents.length) {
      var g = el("g", { class: "pb-token pb-away" }, this.awayLayer);
      el("circle", { cx: 0, cy: 0, r: 2.35, class: "pb-away-disc" }, g);
      var txt = el("text", { x: 0, y: 0.68, "text-anchor": "middle", class: "pb-role" }, g);
      g.style.opacity = "0";
      g.style.transform = "translate(70px, 34px)";
      this.awayPool.push({ g: g, roleText: txt });
    }
    for (var i = 0; i < this.awayPool.length; i++) {
      var slot = this.awayPool[i];
      if (i < opponents.length) {
        var o = opponents[i];
        var role = o.role || "OPP";
        slot.roleText.textContent = role.length > 4 ? role.slice(0, 4) : role;
        slot.g.style.opacity = "1";
        this._setNodePos(slot.g, o.x, o.y, !!instant);
      } else {
        slot.g.style.opacity = "0";
      }
    }
  };

  PitchBoard.prototype.setBall = function (ball, instant) {
    if (!ball || ball.length < 2) {
      this.ballNode.style.opacity = "0";
      return;
    }
    this.ballNode.style.opacity = "1";
    this._setNodePos(this.ballNode, ball[0], ball[1], !!instant);
  };

  PitchBoard.prototype.selectPlayer = function (pid) {
    this.selectedPlayerId = pid;
    this._syncSelection();
    this._updateCaption();
  };

  PitchBoard.prototype._syncSelection = function () {
    for (var i = 0; i < this.homePool.length; i++) {
      var slot = this.homePool[i];
      var isSel = !!this.selectedPlayerId && slot.pid === this.selectedPlayerId;
      slot.g.classList.toggle("pb-selected", isSel);
      if (this.interactive) {
        slot.g.setAttribute("aria-pressed", String(isSel));
      }
    }
  };

  PitchBoard.prototype._updateCaption = function () {
    if (!this.captionEl) return;
    if (this.selectedPlayerId && this.currentPlayers) {
      var found = this.currentPlayers.find(function (p) { return p.id === this.selectedPlayerId; }, this);
      if (found) {
        this.captionEl.innerHTML = "";
        var strong = document.createElement("strong");
        strong.textContent = found.label + " (" + found.role + ")";
        var span = document.createElement("span");
        span.textContent = " " + found.duty;
        this.captionEl.appendChild(strong);
        this.captionEl.appendChild(span);
        return;
      }
    }
    if (this.currentFormation) {
      this.captionEl.textContent = this.interactive
        ? this.currentFormation.summary + " Tap any player for role, or drag players to test shapes."
        : this.currentFormation.summary;
    }
  };

  window.PitchBoard = PitchBoard;
})();
