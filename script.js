/* Diagonal Chess — Interactive Rule & Geometry Visualizers (No Game Engine)
 * Pure educational visualizers: 45° ↔ 0° rotation, overlay filters, piece rays, pawn presets.
 */
(() => {
  "use strict";

  const FILES = "abcdefgh";
  const RANKS = "12345678";
  const SVG_NS = "http://www.w3.org/2000/svg";

  const PALETTE = {
    maple: "#ebd9b9",
    walnut: "#8b5e3c",
    walnutDark: "#362519",
    walnutMid: "#593b27",
    ink: "#241e19",
    brass: "#a87932",
    gold: "#d6a447",
    emerald: "#1f7a5c",
    emeraldSoft: "#2b9470",
    crimson: "#b03a2e",
    terracotta: "#a84c2c",
    cream: "#faf6ee",
  };

  const WHITE_SETUP = {
    "0,0": "K",
    "1,0": "Q",
    "0,1": "B",
    "1,1": "B",
    "0,2": "R",
    "2,0": "R",
    "1,2": "N",
    "2,1": "N",
    "0,3": "P",
    "1,3": "P",
    "2,3": "P",
    "3,3": "P",
    "3,2": "P",
    "3,1": "P",
    "3,0": "P",
    "2,2": "P",
  };

  const PIECE_NAMES = {
    K: "King",
    Q: "Queen",
    R: "Rook",
    B: "Bishop",
    N: "Knight",
    P: "Pawn",
  };

  const START_PIECES = new Map();
  Object.entries(WHITE_SETUP).forEach(([key, kind]) => {
    const [f, r] = key.split(",").map(Number);
    START_PIECES.set(`${f},${r}`, { color: "w", kind });
    START_PIECES.set(`${7 - r},${7 - f}`, { color: "b", kind });
  });

  const WHITE_PROMO = new Set(["4,7", "5,7", "6,7", "7,7", "7,6", "7,5", "7,4"]);
  const BLACK_PROMO = new Set(["0,3", "0,2", "0,1", "0,0", "1,0", "2,0", "3,0"]);

  const CHEVRON_WIDTHS = [1, 2, 3, 4, 5, 6, 7, 8, 7, 6, 5, 4, 3, 2, 1];

  function el(tag, attrs = {}, parent = null) {
    const node = document.createElementNS(SVG_NS, tag);
    Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, String(v)));
    if (parent) parent.appendChild(node);
    return node;
  }

  function sqName(f, r) {
    return FILES[f] + RANKS[r];
  }

  function parseSq(name) {
    return [FILES.indexOf(name[0]), RANKS.indexOf(name[1])];
  }

  function isDark(f, r) {
    return (f + r) % 2 === 0;
  }

  function startingRoleNote(f, r) {
    const key = `${f},${r}`;
    const p = START_PIECES.get(key);
    if (!p) {
      if (f === r) return "Open Central Spine square (dark axis linking both Kings)";
      if (f + r === 7) return "Open Equator square (widest light-square horizontal band)";
      return "Open battlefield square (32 central squares begin empty)";
    }
    const side = p.color === "w" ? "White" : "Black";
    if (p.kind === "K") return `${side} King — pre-sheltered corner apex (no castling)`;
    if (p.kind === "Q") return `${side} Queen — aligned on the vertical b1–h7 corridor`;
    if (p.kind === "B") return `${side} ${isDark(f, r) ? "dark" : "light"}-squared Bishop — moves straight +`;
    if (p.kind === "R") return `${side} Rook — flanks the outer wall; sweeps 45° ×`;
    if (p.kind === "N") return `${side} Knight — tucked behind the pawn spearhead`;
    if (key === "3,3" || key === "4,4") return `${side} Vanguard Pawn — direct Move-1 corner tension vs enemy tip`;
    if (key === "2,2" || key === "5,5") return `${side} Support Pawn — defends the vanguard tip from behind`;
    return `${side} Spearhead Wall Pawn — dual-edge advance, 7-sq promotion rim`;
  }

  function appendPieceSilhouette(parent, color, kind, size) {
    const fill = color === "w" ? "#faf6ee" : "#231c17";
    const stroke = color === "w" ? "#241e19" : "#120e0b";
    const detail = color === "w" ? "#241e19" : "#e8d9be";
    const sw = 1.75;
    const scale = size / 45;
    const g = el("g", {
      transform: `scale(${scale.toFixed(4)}) translate(-22.5,-22.5)`,
      "pointer-events": "none",
    }, parent);

    if (kind === "K") {
      el("path", { d: "M22.5 11.63V6M20 8h5", fill: "none", stroke, "stroke-width": 2, "stroke-linecap": "round" }, g);
      el("path", { d: "M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5", fill, stroke, "stroke-width": sw, "stroke-linejoin": "round" }, g);
      el("path", { d: "M12.5 37c5.5 3.5 14.5 3.5 20 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-2.5-7.5-12-10.5-16-4-3 6 6 10.5 6 10.5v7z", fill, stroke, "stroke-width": sw, "stroke-linejoin": "round" }, g);
      el("path", { d: "M12.5 30c5.5-3 14.5-3 20 0M12.5 33.5c5.5-3 14.5-3 20 0M12.5 37c5.5-3 14.5-3 20 0", fill: "none", stroke: detail, "stroke-width": 1.35, "stroke-linecap": "round" }, g);
    } else if (kind === "Q") {
      el("path", { d: "M9 26c8.5-1.5 21-1.5 27 0l2.5-12.5L31 25l-.3-14.1-5.2 13.6-3-14.5-3 14.5-5.2-13.6L14 25 6.5 13.5 9 26z", fill, stroke, "stroke-width": sw, "stroke-linejoin": "round" }, g);
      el("path", { d: "M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z", fill, stroke, "stroke-width": sw, "stroke-linejoin": "round" }, g);
      el("path", { d: "M11.5 30c3.5-1 18.5-1 22 0M12 33.5c6-1 15-1 21 0", fill: "none", stroke: detail, "stroke-width": 1.35, "stroke-linecap": "round" }, g);
      [[6, 12], [14, 9], [22.5, 8], [31, 9], [39, 12]].forEach(([cx, cy]) => {
        el("circle", { cx, cy, r: 2, fill, stroke, "stroke-width": 1.4 }, g);
      });
    } else if (kind === "R") {
      el("path", { d: "M11 14V9h4v2h5V9h5v2h5V9h4v5z", fill, stroke, "stroke-width": sw, "stroke-linejoin": "round" }, g);
      el("path", { d: "M34 14l-3 3H14l-3-3z", fill, stroke, "stroke-width": sw, "stroke-linejoin": "round" }, g);
      el("path", { d: "M31 17v12.5H14V17z", fill, stroke, "stroke-width": sw, "stroke-linejoin": "round" }, g);
      el("path", { d: "M31 29.5l1.5 2.5h-20l1.5-2.5z", fill, stroke, "stroke-width": sw, "stroke-linejoin": "round" }, g);
      el("path", { d: "M9 39h27v-3H9v3zM12 36v-4h21v4H12z", fill, stroke, "stroke-width": sw, "stroke-linejoin": "round" }, g);
      el("path", { d: "M14 17h17M14 29.5h17", fill: "none", stroke: detail, "stroke-width": 1.25 }, g);
    } else if (kind === "B") {
      el("path", { d: "M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.35.49-2.32.47-3-.5 1.35-1.94 3-2 3-2z", fill, stroke, "stroke-width": sw, "stroke-linejoin": "round" }, g);
      el("path", { d: "M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z", fill, stroke, "stroke-width": sw, "stroke-linejoin": "round" }, g);
      el("circle", { cx: 22.5, cy: 8, r: 2.5, fill, stroke, "stroke-width": sw }, g);
      el("path", { d: "M17.5 26h10M15 30h15M22.5 15.5v5M20 18h5", fill: "none", stroke: detail, "stroke-width": 1.45, "stroke-linecap": "round" }, g);
    } else if (kind === "N") {
      el("path", { d: "M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21", fill, stroke, "stroke-width": sw, "stroke-linejoin": "round" }, g);
      el("path", { d: "M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.04-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.99-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.99 2.5-3c1 0 1 3 1 3", fill, stroke, "stroke-width": sw, "stroke-linejoin": "round" }, g);
      el("circle", { cx: 15, cy: 15.5, r: 1.1, fill: detail }, g);
      el("circle", { cx: 8.7, cy: 25.5, r: 0.85, fill: detail }, g);
      el("path", { d: "M24.5 10.5c5.8 1.6 10.4 7.7 10.5 25.5", fill: "none", stroke: detail, "stroke-width": 1.25, "stroke-linecap": "round" }, g);
    } else if (kind === "P") {
      el("path", { d: "M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z", fill, stroke, "stroke-width": sw, "stroke-linejoin": "round" }, g);
    }
    return g;
  }

  function addArrowDefs(svg, prefix) {
    const defs = el("defs", {}, svg);
    [
      ["emerald", PALETTE.emerald],
      ["crimson", PALETTE.crimson],
      ["brass", PALETTE.brass],
      ["terra", PALETTE.terracotta],
    ].forEach(([name, color]) => {
      const m = el("marker", {
        id: `${prefix}-arr-${name}`,
        viewBox: "0 0 10 10",
        refX: "7.5",
        refY: "5",
        markerWidth: "6",
        markerHeight: "6",
        orient: "auto-start-reverse",
      }, defs);
      el("path", { d: "M 0 1 L 10 5 L 0 9 z", fill: color }, m);
    });
  }

  function drawLineArrow(parent, x1, y1, x2, y2, color, markerId, width = 3, dashed = false) {
    const attrs = {
      x1: x1.toFixed(1),
      y1: y1.toFixed(1),
      x2: x2.toFixed(1),
      y2: y2.toFixed(1),
      stroke: color,
      "stroke-width": width,
      "stroke-linecap": "round",
      "marker-end": `url(#${markerId})`,
      "pointer-events": "none",
    };
    if (dashed) attrs["stroke-dasharray"] = "6,4";
    return el("line", attrs, parent);
  }

  /* ---------------------------------------------------------------------
   * 1. HERO INTERACTIVE BOARD (Smooth -45° Diamond <-> 0° Classical)
   * ------------------------------------------------------------------- */
  const heroSvg = document.getElementById("hero-board-svg");
  const heroState = {
    rotated: true,
    overlay: "setup",
  };

  function buildHeroBoard() {
    if (!heroSvg) return;
    heroSvg.innerHTML = "";
    addArrowDefs(heroSvg, "hero");

    const S = 45; // square side length in local upright space (8*S = 360, diagonal = 509)
    const center = el("g", { transform: "translate(325,325)" }, heroSvg);
    const rotor = el("g", { id: "hero-board-rotor" }, center);
    rotor.style.transform = heroState.rotated ? "rotate(-45deg)" : "rotate(0deg)";

    // Mitered walnut frame around (-4S..+4S)
    const framePad = 19;
    const h = 4 * S + framePad;
    el("rect", {
      x: -h,
      y: -h,
      width: 2 * h,
      height: 2 * h,
      rx: 5,
      fill: PALETTE.walnutDark,
      stroke: PALETTE.ink,
      "stroke-width": 1.4,
    }, rotor);
    el("rect", {
      x: -4 * S - 8,
      y: -4 * S - 8,
      width: 8 * S + 16,
      height: 8 * S + 16,
      fill: "none",
      stroke: PALETTE.brass,
      "stroke-width": 1.3,
      "stroke-opacity": 0.85,
    }, rotor);

    const sqGroup = el("g", { id: "hero-squares" }, rotor);
    const overlayGroup = el("g", { id: "hero-overlays", "pointer-events": "none" }, rotor);
    const pieceGroup = el("g", { id: "hero-pieces", "pointer-events": "none" }, rotor);

    for (let f = 0; f < 8; f++) {
      for (let r = 0; r < 8; r++) {
        // Upright classical positions: a1 bottom-left, h8 top-right
        const x = (f - 4) * S;
        const y = (3 - r) * S;
        const cx = x + S / 2;
        const cy = y + S / 2;

        const rect = el("rect", {
          x,
          y,
          width: S,
          height: S,
          fill: isDark(f, r) ? PALETTE.walnut : PALETTE.maple,
          stroke: PALETTE.walnutDark,
          "stroke-width": 0.5,
          "stroke-opacity": 0.4,
          class: "board-svg-sq",
          "data-f": f,
          "data-r": r,
          tabindex: 0,
          role: "button",
          "aria-label": `Square ${sqName(f, r)}`,
        }, sqGroup);

        const updateInspector = () => renderInspector(f, r);
        rect.addEventListener("mouseenter", updateInspector);
        rect.addEventListener("click", updateInspector);
        rect.addEventListener("focus", updateInspector);

        // Edge labels on frame
        if (r === 0) {
          const lbl = el("g", { transform: `translate(${cx},${4 * S + 12})` }, rotor);
          const up = el("g", { class: "piece-upright" }, lbl);
          up.style.transform = heroState.rotated ? "rotate(45deg)" : "rotate(0deg)";
          const t = el("text", {
            "text-anchor": "middle",
            "dominant-baseline": "central",
            "font-family": "JetBrains Mono, monospace",
            "font-size": 10.5,
            "font-weight": 600,
            fill: "#e8d9be",
          }, up);
          t.textContent = FILES[f];
        }
        if (f === 0) {
          const lbl = el("g", { transform: `translate(${-4 * S - 12},${cy})` }, rotor);
          const up = el("g", { class: "piece-upright" }, lbl);
          up.style.transform = heroState.rotated ? "rotate(45deg)" : "rotate(0deg)";
          const t = el("text", {
            "text-anchor": "middle",
            "dominant-baseline": "central",
            "font-family": "JetBrains Mono, monospace",
            "font-size": 10.5,
            "font-weight": 600,
            fill: "#e8d9be",
          }, up);
          t.textContent = RANKS[r];
        }

        // Pieces (hidden only when viewing Chevrons to keep numbers ultra clear)
        const p = START_PIECES.get(`${f},${r}`);
        if (p) {
          const pos = el("g", { transform: `translate(${cx},${cy})` }, pieceGroup);
          const up = el("g", { class: "piece-upright" }, pos);
          up.style.transform = heroState.rotated ? "rotate(45deg)" : "rotate(0deg)";
          appendPieceSilhouette(up, p.color, p.kind, S * 0.88);
        }
      }
    }

    // Corner badges fixed outside the board in view coordinates (when in diamond view)
    const badgeLayer = el("g", { id: "hero-corner-badges", "pointer-events": "none" }, heroSvg);
    const badgePositions = [
      { x: 325, y: 18, text: "h8 · N" },
      { x: 325, y: 632, text: "a1 · S" },
      { x: 18, y: 325, text: "a8" },
      { x: 632, y: 325, text: "h1" },
    ];
    badgePositions.forEach((b) => {
      const w = b.text.length > 3 ? 58 : 34;
      el("rect", {
        x: b.x - w / 2,
        y: b.y - 11,
        width: w,
        height: 22,
        rx: 4,
        fill: PALETTE.walnutDark,
        stroke: PALETTE.brass,
        "stroke-width": 1,
      }, badgeLayer);
      const t = el("text", {
        x: b.x,
        y: b.y + 0.5,
        "text-anchor": "middle",
        "dominant-baseline": "central",
        "font-family": "JetBrains Mono, monospace",
        "font-size": 10.5,
        "font-weight": 700,
        fill: PALETTE.cream,
      }, badgeLayer);
      t.textContent = b.text;
    });

    applyHeroOverlay();
    renderInspector(3, 3);
  }

  function applyHeroOverlay() {
    const ov = document.getElementById("hero-overlays");
    const pieces = document.getElementById("hero-pieces");
    if (!ov || !pieces) return;
    ov.innerHTML = "";

    const S = 45;
    pieces.style.opacity = heroState.overlay === "chevrons" ? "0.2" : "1";
    pieces.style.transition = "opacity 0.3s ease";

    if (heroState.overlay === "setup") {
      // Subtle 4x4 citadel outline for White & Black
      el("rect", {
        x: -4 * S + 1.5,
        y: 0 + 1.5,
        width: 4 * S - 3,
        height: 4 * S - 3,
        fill: PALETTE.gold,
        "fill-opacity": 0.14,
        stroke: PALETTE.cream,
        "stroke-width": 2,
        "stroke-dasharray": "6,4",
        "stroke-opacity": 0.72,
      }, ov);
      el("rect", {
        x: 0 + 1.5,
        y: -4 * S + 1.5,
        width: 4 * S - 3,
        height: 4 * S - 3,
        fill: PALETTE.terracotta,
        "fill-opacity": 0.14,
        stroke: PALETTE.ink,
        "stroke-width": 2,
        "stroke-dasharray": "6,4",
        "stroke-opacity": 0.6,
      }, ov);
      // Vanguard tension dashed connector between d4 & e5
      el("line", {
        x1: -S * 0.12,
        y1: S * 0.12,
        x2: S * 0.12,
        y2: -S * 0.12,
        stroke: PALETTE.crimson,
        "stroke-width": 4,
        "stroke-linecap": "round",
      }, ov);
    } else if (heroState.overlay === "chevrons") {
      for (let f = 0; f < 8; f++) {
        for (let r = 0; r < 8; r++) {
          const x = (f - 4) * S;
          const y = (3 - r) * S;
          const chev = f + r + 1;
          const dark = isDark(f, r);
          el("rect", {
            x: x + 1,
            y: y + 1,
            width: S - 2,
            height: S - 2,
            fill: chev === 8 ? PALETTE.terracotta : dark ? PALETTE.walnutDark : PALETTE.gold,
            "fill-opacity": chev === 8 ? 0.55 : 0.28,
          }, ov);
          const pos = el("g", { transform: `translate(${x + S / 2},${y + S / 2})` }, ov);
          const up = el("g", { class: "piece-upright" }, pos);
          up.style.transform = heroState.rotated ? "rotate(45deg)" : "rotate(0deg)";
          const t = el("text", {
            "text-anchor": "middle",
            "dominant-baseline": "central",
            "font-family": "JetBrains Mono, monospace",
            "font-size": 12.5,
            "font-weight": 700,
            fill: dark || chev === 8 ? PALETTE.cream : PALETTE.ink,
          }, up);
          t.textContent = String(chev);
        }
      }
    } else if (heroState.overlay === "axes") {
      for (let f = 0; f < 8; f++) {
        for (let r = 0; r < 8; r++) {
          const x = (f - 4) * S;
          const y = (3 - r) * S;
          if (f === r) {
            el("rect", { x: x + 1, y: y + 1, width: S - 2, height: S - 2, fill: PALETTE.emerald, "fill-opacity": 0.48, stroke: PALETTE.emerald, "stroke-width": 1.4 }, ov);
          } else if (f + r === 7) {
            el("rect", { x: x + 1, y: y + 1, width: S - 2, height: S - 2, fill: PALETTE.terracotta, "fill-opacity": 0.42, stroke: PALETTE.terracotta, "stroke-width": 1.4 }, ov);
          } else if (f - r === 1) {
            el("rect", { x: x + 1, y: y + 1, width: S - 2, height: S - 2, fill: PALETTE.gold, "fill-opacity": 0.34, stroke: PALETTE.brass, "stroke-width": 1.1 }, ov);
          }
        }
      }
    } else if (heroState.overlay === "promo") {
      for (let f = 0; f < 8; f++) {
        for (let r = 0; r < 8; r++) {
          const key = `${f},${r}`;
          const x = (f - 4) * S;
          const y = (3 - r) * S;
          if (WHITE_PROMO.has(key)) {
            el("rect", { x: x + 1, y: y + 1, width: S - 2, height: S - 2, fill: PALETTE.gold, "fill-opacity": 0.65, stroke: PALETTE.brass, "stroke-width": 2 }, ov);
          } else if (BLACK_PROMO.has(key)) {
            el("rect", { x: x + 1, y: y + 1, width: S - 2, height: S - 2, fill: PALETTE.terracotta, "fill-opacity": 0.56, stroke: PALETTE.crimson, "stroke-width": 2 }, ov);
          } else if ((r === 7 && f < 4) || (f === 7 && r < 4)) {
            el("rect", { x: x + 1, y: y + 1, width: S - 2, height: S - 2, fill: PALETTE.emeraldSoft, "fill-opacity": 0.25 }, ov);
          }
        }
      }
      // Flank funnel arrows in upright coordinates
      drawLineArrow(ov, -3.5 * S, -3.5 * S, 0.2 * S, -3.5 * S, PALETTE.emerald, "hero-arr-emerald", 3.4);
      drawLineArrow(ov, 3.5 * S, 3.5 * S, 3.5 * S, -0.2 * S, PALETTE.emerald, "hero-arr-emerald", 3.4);
    }
  }

  function toggleHeroRotation() {
    heroState.rotated = !heroState.rotated;
    const rotor = document.getElementById("hero-board-rotor");
    const btn = document.getElementById("toggle-rotation");
    const badges = document.getElementById("hero-corner-badges");
    if (rotor) rotor.style.transform = heroState.rotated ? "rotate(-45deg)" : "rotate(0deg)";
    document.querySelectorAll("#hero-board-svg .piece-upright").forEach((node) => {
      node.style.transform = heroState.rotated ? "rotate(45deg)" : "rotate(0deg)";
    });
    if (badges) {
      badges.style.transition = "opacity 0.35s ease";
      badges.style.opacity = heroState.rotated ? "1" : "0";
    }
    if (btn) {
      btn.textContent = heroState.rotated ? "0° Square" : "45° Diamond";
      btn.setAttribute("aria-pressed", String(heroState.rotated));
    }
  }

  function renderInspector(f, r) {
    const coordEl = document.getElementById("ins-coord");
    const metaEl = document.getElementById("ins-meta");
    const roleEl = document.getElementById("ins-role");
    if (!coordEl || !metaEl || !roleEl) return;
    const chev = f + r + 1;
    const colorStr = isDark(f, r) ? "Dark square" : "Light square";
    coordEl.textContent = sqName(f, r);
    metaEl.textContent = `${colorStr} · Chevron ${chev} of 15 (${CHEVRON_WIDTHS[chev - 1]} sq wide)`;
    roleEl.textContent = startingRoleNote(f, r);
  }

  function wireHeroControls() {
    const rotBtn = document.getElementById("toggle-rotation");
    if (rotBtn) rotBtn.addEventListener("click", toggleHeroRotation);

    document.querySelectorAll("[data-overlay]").forEach((btn) => {
      btn.addEventListener("click", () => {
        heroState.overlay = btn.getAttribute("data-overlay");
        document.querySelectorAll("[data-overlay]").forEach((b) => {
          const active = b === btn;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-pressed", String(active));
        });
        applyHeroOverlay();
      });
    });
  }

  /* ---------------------------------------------------------------------
   * SHARED DIAMOND SVG RENDERER (for Atlas & Pawn Lifecycle)
   * ------------------------------------------------------------------- */
  function createDiamondBoard(svg, opts) {
    const { x0, yBottom, d, overlays = {}, onClickSquare = null, prefix = "d" } = opts;
    svg.innerHTML = "";
    addArrowDefs(svg, prefix);

    const pts = (pad) =>
      [
        [x0, yBottom - 16 * d - pad],
        [x0 + 8 * d + pad, yBottom - 8 * d],
        [x0, yBottom + pad],
        [x0 - 8 * d - pad, yBottom - 8 * d],
      ]
        .map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`)
        .join(" ");

    el("polygon", { points: pts(16), fill: PALETTE.walnutDark, stroke: PALETTE.ink, "stroke-width": 1.4 }, svg);
    el("polygon", { points: pts(7), fill: "none", stroke: PALETTE.brass, "stroke-width": 1.2, "stroke-opacity": 0.85 }, svg);

    const sqCenter = (f, r) => [x0 + (f - r) * d, yBottom - (f + r + 1) * d];
    const sqPoly = (cx, cy, r) =>
      [
        [cx, cy - r],
        [cx + r, cy],
        [cx, cy + r],
        [cx - r, cy],
      ]
        .map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`)
        .join(" ");

    for (let f = 0; f < 8; f++) {
      for (let r = 0; r < 8; r++) {
        const [cx, cy] = sqCenter(f, r);
        const poly = el("polygon", {
          points: sqPoly(cx, cy, d),
          fill: isDark(f, r) ? PALETTE.walnut : PALETTE.maple,
          stroke: PALETTE.walnutDark,
          "stroke-width": 0.55,
          "stroke-opacity": 0.42,
          class: onClickSquare ? "board-svg-sq" : "",
        }, svg);

        if (onClickSquare) {
          poly.addEventListener("click", () => onClickSquare(f, r));
        }

        const ov = overlays[`${f},${r}`];
        if (ov) {
          el("polygon", {
            points: sqPoly(cx, cy, d - 1.1),
            fill: ov.fill,
            "fill-opacity": ov.opacity,
            stroke: ov.stroke || "none",
            "stroke-width": ov.sw || 0,
            "pointer-events": "none",
          }, svg);
        }
      }
    }

    // Minimal apex tags
    const tagStyle = {
      "font-family": "JetBrains Mono, monospace",
      "font-size": 11,
      "font-weight": 700,
      fill: "#6f6154",
      "text-anchor": "middle",
    };
    const topLbl = el("text", { x: x0, y: yBottom - 16 * d - 24, ...tagStyle }, svg);
    topLbl.textContent = "h8";
    const botLbl = el("text", { x: x0, y: yBottom + 32, ...tagStyle }, svg);
    botLbl.textContent = "a1";
    const leftLbl = el("text", { x: x0 - 8 * d - 30, y: yBottom - 8 * d + 4, ...tagStyle }, svg);
    leftLbl.textContent = "a8";
    const rightLbl = el("text", { x: x0 + 8 * d + 30, y: yBottom - 8 * d + 4, ...tagStyle }, svg);
    rightLbl.textContent = "h1";

    return { sqCenter };
  }

  /* ---------------------------------------------------------------------
   * 2. INTERACTIVE PIECE TRAJECTORY ATLAS
   * ------------------------------------------------------------------- */
  const PIECE_DOCS = {
    B: {
      title: "Bishop",
      axisTag: "Visual Axis: Straight + (Vertical & Horizontal)",
      isRook: false,
      defaultSq: [3, 3],
      description:
        "Because Bishops glide corner-to-corner through square vertices, rotating the board 45° snaps their paths completely upright. From the player's chair, Bishops act as long-range cannons firing straight down the Central Spine toward the enemy apex and straight across horizontal chevrons.",
      mechanics: "Corner-to-corner rays (4 directions)",
      colorLock: "Always stays on its starting color",
      startingSq: "a2 (L) & b2 (D) · g8 (L) & g7 (D)",
    },
    R: {
      title: "Rook",
      axisTag: "Visual Axis: 45° × (Border-Parallel)",
      isRook: true,
      defaultSq: [3, 3],
      description:
        "Rooks travel across square edges along files and ranks — meaning visually they slice diagonally at 45° parallel to the diamond's four outer walls. Instead of owning vertical open files, Rooks dominate sweeping flanking highways wrapping around the opponent's 4×4 citadel.",
      mechanics: "Edge-to-edge rays (4 directions)",
      colorLock: "Alternates colors every single step",
      startingSq: "a3 & c1 · f8 & h6",
    },
    Q: {
      title: "Queen",
      axisTag: "Visual Axis: Full 8-Ray Compass (+ and ×)",
      isRook: false,
      defaultSq: [4, 3],
      description:
        "Combining the straight-axis Bishop and the border-parallel Rook, the Queen commands all eight radiating compass lines. Starting on b1 (White) and h7 (Black), the two Queens directly oppose each other along the vertical b1–h7 corridor from move one.",
      mechanics: "All 8 orthogonal + diagonal rays",
      colorLock: "Unrestricted across all 64 squares",
      startingSq: "b1 (White) · h7 (Black)",
    },
    N: {
      title: "Knight",
      axisTag: "Visual Axis: Tilted (2, 1) L-Leap",
      isRook: true,
      defaultSq: [3, 3],
      description:
        "Knights retain their exact (±1, ±2) / (±2, ±1) file-and-rank leap, jumping cleanly over the crowded spearhead pawn shield. Because the diamond narrows rapidly into the citadels, a centralized Knight exerts brutal pressure while corner Knights lose mobility sharply.",
      mechanics: "Up to 8 leaping targets (jumps blockers)",
      colorLock: "Always lands on the opposite color",
      startingSq: "b3 & c2 · f7 & g6",
    },
    K: {
      title: "King",
      axisTag: "Visual Axis: 1-Square Radial Step (No Castling)",
      isRook: false,
      defaultSq: [0, 0],
      description:
        "The King steps one square in any of the 8 compass directions. Because both Kings start tucked inside the a1 and h8 corner citadels behind concentric walls of pieces and pawns, they begin pre-sheltered — making traditional castling unnecessary and disabled.",
      mechanics: "1 square in any direction; no castling",
      colorLock: "Adjacent corner squares keep color",
      startingSq: "a1 (White apex) · h8 (Black apex)",
    },
    P: {
      title: "Pawn",
      axisTag: "Visual Axis: Dual-Edge Advance · Straight Capture",
      isRook: false,
      defaultSq: [3, 3],
      description:
        "Rotating the board turns a pawn's flat front edge into a pointed tip. Pawns step forward across either forward square edge (NW or NE for White; SW or SE for Black) and capture straight ahead corner-to-corner. Every pawn may sprint 2 squares on its opening turn along one straight edge direction.",
      mechanics: "2 edge steps · 1 corner capture · e.p.",
      colorLock: "Advances alternate color; captures keep color",
      startingSq: "a4–d4–d1 + c3 · e8–e5–h5 + f6",
    },
  };

  const atlasState = {
    piece: "B",
    f: 3,
    r: 3,
    pawnColor: "w",
  };

  function getPieceMoves(kind, f, r, pawnColor) {
    const moves = [];
    const captures = [];
    const rays = [];

    const addRay = (df, dr) => {
      let cf = f + df;
      let cr = r + dr;
      let last = null;
      while (cf >= 0 && cf < 8 && cr >= 0 && cr < 8) {
        moves.push([cf, cr]);
        last = [cf, cr];
        cf += df;
        cr += dr;
      }
      if (last) rays.push(last);
    };

    if (kind === "B") {
      [[1, 1], [-1, -1], [1, -1], [-1, 1]].forEach(([df, dr]) => addRay(df, dr));
    } else if (kind === "R") {
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([df, dr]) => addRay(df, dr));
    } else if (kind === "Q") {
      [[1, 1], [-1, -1], [1, -1], [-1, 1], [1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([df, dr]) => addRay(df, dr));
    } else if (kind === "K") {
      [[1, 1], [-1, -1], [1, -1], [-1, 1], [1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([df, dr]) => {
        const nf = f + df;
        const nr = r + dr;
        if (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) moves.push([nf, nr]);
      });
    } else if (kind === "N") {
      [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]].forEach(([df, dr]) => {
        const nf = f + df;
        const nr = r + dr;
        if (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) moves.push([nf, nr]);
      });
    } else if (kind === "P") {
      const dir = pawnColor === "w" ? 1 : -1;
      // Dual-edge advance
      [[dir, 0], [0, dir]].forEach(([df, dr]) => {
        const nf = f + df;
        const nr = r + dr;
        if (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) moves.push([nf, nr]);
        // Show 2-square sprint if placed on a starting pawn square for that side
        const startCheck = pawnColor === "w" ? (START_PIECES.get(`${f},${r}`)?.color === "w" && START_PIECES.get(`${f},${r}`)?.kind === "P") : (START_PIECES.get(`${f},${r}`)?.color === "b" && START_PIECES.get(`${f},${r}`)?.kind === "P");
        const n2f = f + 2 * df;
        const n2r = r + 2 * dr;
        if (startCheck && n2f >= 0 && n2f < 8 && n2r >= 0 && n2r < 8) {
          moves.push([n2f, n2r]);
        }
      });
      // Straight-ahead forward corner capture
      const cf = f + dir;
      const cr = r + dir;
      if (cf >= 0 && cf < 8 && cr >= 0 && cr < 8) captures.push([cf, cr]);
    }

    return { moves, captures, rays };
  }

  function renderAtlas() {
    const svg = document.getElementById("atlas-svg");
    if (!svg) return;

    const { piece, f, r, pawnColor } = atlasState;
    const { moves, captures, rays } = getPieceMoves(piece, f, r, pawnColor);

    const overlays = {};
    overlays[`${f},${r}`] = { fill: PALETTE.gold, opacity: 0.56, stroke: PALETTE.brass, sw: 2 };
    moves.forEach(([mf, mr]) => {
      overlays[`${mf},${mr}`] = { fill: PALETTE.emeraldSoft, opacity: 0.42, stroke: PALETTE.emerald, sw: 1.2 };
    });
    captures.forEach(([cf, cr]) => {
      overlays[`${cf},${cr}`] = { fill: PALETTE.crimson, opacity: 0.48, stroke: PALETTE.crimson, sw: 1.8 };
    });

    const d = 26.5;
    const { sqCenter } = createDiamondBoard(svg, {
      x0: 260,
      yBottom: 468,
      d,
      overlays,
      prefix: "atlas",
      onClickSquare: (nf, nr) => {
        atlasState.f = nf;
        atlasState.r = nr;
        renderAtlas();
      },
    });

    const [px, py] = sqCenter(f, r);

    // Draw rays for sliding pieces
    if (rays.length) {
      rays.forEach(([tf, tr]) => {
        const [tx, ty] = sqCenter(tf, tr);
        const vx = tx - px;
        const vy = ty - py;
        const len = Math.hypot(vx, vy) || 1;
        drawLineArrow(
          svg,
          px + (vx / len) * 18,
          py + (vy / len) * 18,
          tx - (vx / len) * 6,
          ty - (vy / len) * 6,
          piece === "R" ? PALETTE.terracotta : PALETTE.emerald,
          piece === "R" ? "atlas-arr-terra" : "atlas-arr-emerald",
          2.6
        );
      });
    } else if (piece === "N") {
      moves.forEach(([mf, mr]) => {
        const [tx, ty] = sqCenter(mf, mr);
        el("circle", { cx: tx, cy: ty, r: 5, fill: PALETTE.emerald, "pointer-events": "none" }, svg);
      });
    } else if (piece === "P") {
      moves.forEach(([mf, mr]) => {
        const [tx, ty] = sqCenter(mf, mr);
        const vx = tx - px;
        const vy = ty - py;
        const len = Math.hypot(vx, vy) || 1;
        const isTwo = Math.abs(mf - f) === 2 || Math.abs(mr - r) === 2;
        if (!isTwo) {
          drawLineArrow(svg, px + (vx / len) * 13, py + (vy / len) * 13, tx - (vx / len) * 6, ty - (vy / len) * 6, PALETTE.emerald, "atlas-arr-emerald", 2.8);
        } else {
          drawLineArrow(svg, px + (vx / len) * 24, py + (vy / len) * 24, tx - (vx / len) * 6, ty - (vy / len) * 6, PALETTE.emerald, "atlas-arr-emerald", 2.2, true);
        }
      });
      captures.forEach(([cf, cr]) => {
        const [tx, ty] = sqCenter(cf, cr);
        const vx = tx - px;
        const vy = ty - py;
        const len = Math.hypot(vx, vy) || 1;
        drawLineArrow(svg, px + (vx / len) * 14, py + (vy / len) * 14, tx - (vx / len) * 12, ty - (vy / len) * 12, PALETTE.crimson, "atlas-arr-crimson", 3.0);
        el("circle", { cx: tx, cy: ty, r: 6, fill: "none", stroke: PALETTE.crimson, "stroke-width": 2, "pointer-events": "none" }, svg);
      });
    }

    // Place demonstration piece upright
    const pg = el("g", { transform: `translate(${px.toFixed(1)},${py.toFixed(1)})`, "pointer-events": "none" }, svg);
    appendPieceSilhouette(pg, piece === "P" ? pawnColor : "w", piece, d * 1.44);

    // Update detail card
    const doc = PIECE_DOCS[piece];
    const axisTag = document.getElementById("atlas-axis-tag");
    axisTag.textContent = doc.axisTag;
    axisTag.classList.toggle("is-rook", doc.isRook);
    document.getElementById("atlas-title").textContent = doc.title;
    document.getElementById("atlas-desc").textContent = doc.description;
    document.getElementById("atlas-stat-sq").textContent = `${sqName(f, r)} (${isDark(f, r) ? "Dark" : "Light"})`;
    document.getElementById("atlas-stat-reach").textContent = `${moves.length} move${moves.length === 1 ? "" : "s"}${piece === "P" ? ` · ${captures.length} cap` : ""}`;
    document.getElementById("atlas-stat-mech").textContent = doc.mechanics;
    document.getElementById("atlas-stat-start").textContent = doc.startingSq;

    const pawnToggleRow = document.getElementById("pawn-side-row");
    pawnToggleRow.style.display = piece === "P" ? "flex" : "none";
    document.getElementById("pawn-side-toggle").textContent =
      pawnColor === "w" ? "Viewing: White Pawn (Moving North)" : "Viewing: Black Pawn (Moving South)";
  }

  function wireAtlasControls() {
    document.querySelectorAll(".piece-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        const kind = btn.getAttribute("data-piece");
        atlasState.piece = kind;
        atlasState.f = PIECE_DOCS[kind].defaultSq[0];
        atlasState.r = PIECE_DOCS[kind].defaultSq[1];
        document.querySelectorAll(".piece-tab").forEach((b) => {
          const active = b === btn;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-selected", String(active));
        });
        renderAtlas();
      });
    });

    const sideToggle = document.getElementById("pawn-side-toggle");
    if (sideToggle) {
      sideToggle.addEventListener("click", () => {
        atlasState.pawnColor = atlasState.pawnColor === "w" ? "b" : "w";
        atlasState.f = atlasState.pawnColor === "w" ? 3 : 4;
        atlasState.r = atlasState.pawnColor === "w" ? 3 : 4;
        renderAtlas();
      });
    }
  }

  /* ---------------------------------------------------------------------
   * 3. PAWN LIFECYCLE & PROMOTION EXPLORER (4 Presets)
   * ------------------------------------------------------------------- */
  const LIFECYCLE_PRESETS = {
    vanguard: {
      caption:
        "From move one, White's tip pawn on d4 and Black's tip pawn on e5 lock eyes straight down the Central Spine. Because pawns capture corner-to-corner (+1, +1 for White; -1, -1 for Black), either side may open with an immediate exchange (1. dxe5) — immediately answered by Black's support pawn (1... fxe5) defending from f6.",
      render(svg) {
        const d = 26.5;
        const overlays = {
          "2,2": { fill: PALETTE.emeraldSoft, opacity: 0.28, stroke: PALETTE.emerald, sw: 1.2 },
          "5,5": { fill: PALETTE.emeraldSoft, opacity: 0.28, stroke: PALETTE.emerald, sw: 1.2 },
          "3,3": { fill: PALETTE.gold, opacity: 0.5, stroke: PALETTE.brass, sw: 1.8 },
          "4,4": { fill: PALETTE.crimson, opacity: 0.42, stroke: PALETTE.crimson, sw: 1.8 },
          "3,4": { fill: PALETTE.emeraldSoft, opacity: 0.34, stroke: PALETTE.emerald, sw: 1.2 },
          "4,3": { fill: PALETTE.emeraldSoft, opacity: 0.34, stroke: PALETTE.emerald, sw: 1.2 },
        };
        const { sqCenter } = createDiamondBoard(svg, { x0: 260, yBottom: 468, d, overlays, prefix: "lc" });
        const [d4x, d4y] = sqCenter(3, 3);
        const [e5x, e5y] = sqCenter(4, 4);
        const [c3x, c3y] = sqCenter(2, 2);
        const [f6x, f6y] = sqCenter(5, 5);
        const [d5x, d5y] = sqCenter(3, 4);
        const [e4x, e4y] = sqCenter(4, 3);

        drawLineArrow(svg, d4x - 10, d4y - 10, d5x + 6, d5y + 6, PALETTE.emerald, "lc-arr-emerald", 2.6);
        drawLineArrow(svg, d4x + 10, d4y - 10, e4x - 6, e4y + 6, PALETTE.emerald, "lc-arr-emerald", 2.6);
        drawLineArrow(svg, d4x, d4y - 16, e5x, e5y + 16, PALETTE.crimson, "lc-arr-crimson", 3.2);
        drawLineArrow(svg, c3x, c3y - 16, d4x, d4y + 16, PALETTE.brass, "lc-arr-brass", 2.0, true);
        drawLineArrow(svg, f6x, f6y + 16, e5x, e5y - 16, PALETTE.brass, "lc-arr-brass", 2.0, true);

        [["w", "P", c3x, c3y], ["w", "P", d4x, d4y], ["b", "P", e5x, e5y], ["b", "P", f6x, f6y]].forEach(([c, k, x, y]) => {
          const g = el("g", { transform: `translate(${x.toFixed(1)},${y.toFixed(1)})` }, svg);
          appendPieceSilhouette(g, c, k, d * 1.42);
        });
      },
    },
    sprint: {
      caption:
        "From any of its 8 starting squares, a pawn may push 2 unobstructed squares in a single straight edge direction (either all along its file or all along its rank — never bending mid-move). For example, White's d4 pawn can leap to d6 (NW) or f4 (NE), and flank pawn a4 can sprint straight up the wall to a6.",
      render(svg) {
        const d = 26.5;
        const overlays = {
          "3,3": { fill: PALETTE.gold, opacity: 0.48, stroke: PALETTE.brass, sw: 1.8 },
          "3,4": { fill: PALETTE.emeraldSoft, opacity: 0.3, stroke: PALETTE.emerald, sw: 1 },
          "3,5": { fill: PALETTE.emeraldSoft, opacity: 0.5, stroke: PALETTE.emerald, sw: 1.6 },
          "4,3": { fill: PALETTE.emeraldSoft, opacity: 0.3, stroke: PALETTE.emerald, sw: 1 },
          "5,3": { fill: PALETTE.emeraldSoft, opacity: 0.5, stroke: PALETTE.emerald, sw: 1.6 },
          "0,3": { fill: PALETTE.gold, opacity: 0.48, stroke: PALETTE.brass, sw: 1.8 },
          "0,5": { fill: PALETTE.emeraldSoft, opacity: 0.5, stroke: PALETTE.emerald, sw: 1.6 },
        };
        const { sqCenter } = createDiamondBoard(svg, { x0: 260, yBottom: 468, d, overlays, prefix: "lc" });
        const [d4x, d4y] = sqCenter(3, 3);
        const [d6x, d6y] = sqCenter(3, 5);
        const [f4x, f4y] = sqCenter(5, 3);
        const [a4x, a4y] = sqCenter(0, 3);
        const [a6x, a6y] = sqCenter(0, 5);

        drawLineArrow(svg, d4x - 10, d4y - 10, d6x + 6, d6y + 6, PALETTE.emerald, "lc-arr-emerald", 3, true);
        drawLineArrow(svg, d4x + 10, d4y - 10, f4x - 6, f4y + 6, PALETTE.emerald, "lc-arr-emerald", 3, true);
        drawLineArrow(svg, a4x - 10, a4y - 10, a6x + 6, a6y + 6, PALETTE.emerald, "lc-arr-emerald", 3, true);

        [["w", "P", d4x, d4y], ["w", "P", a4x, a4y]].forEach(([c, k, x, y]) => {
          const g = el("g", { transform: `translate(${x.toFixed(1)},${y.toFixed(1)})` }, svg);
          appendPieceSilhouette(g, c, k, d * 1.42);
        });
      },
    },
    ep: {
      caption:
        "If a pawn sprints 2 squares and leaps over a square directly targeted by an enemy pawn's forward-corner capture, the enemy pawn may capture it en passant on the skipped square on the very next turn. Here White sprints d2 → d4 passing d3; Black's pawn on e4 intercepts via exd3 e.p.",
      render(svg) {
        const d = 26.5;
        const overlays = {
          "3,1": { fill: PALETTE.gold, opacity: 0.25, stroke: PALETTE.brass, sw: 1.2 },
          "3,2": { fill: PALETTE.crimson, opacity: 0.44, stroke: PALETTE.crimson, sw: 1.9 },
          "3,3": { fill: PALETTE.emeraldSoft, opacity: 0.42, stroke: PALETTE.emerald, sw: 1.5 },
          "4,3": { fill: PALETTE.terracotta, opacity: 0.46, stroke: PALETTE.crimson, sw: 1.5 },
        };
        const { sqCenter } = createDiamondBoard(svg, { x0: 260, yBottom: 468, d, overlays, prefix: "lc" });
        const [d2x, d2y] = sqCenter(3, 1);
        const [d3x, d3y] = sqCenter(3, 2);
        const [d4x, d4y] = sqCenter(3, 3);
        const [e4x, e4y] = sqCenter(4, 3);

        drawLineArrow(svg, d2x - 8, d2y - 8, d4x + 7, d4y + 7, PALETTE.emerald, "lc-arr-emerald", 2.8, true);
        drawLineArrow(svg, e4x, e4y + 15, d3x, d3y - 14, PALETTE.crimson, "lc-arr-crimson", 3.2);
        el("circle", { cx: d3x, cy: d3y, r: 6.5, fill: "none", stroke: PALETTE.crimson, "stroke-width": 2.1 }, svg);

        const ghost = el("g", { transform: `translate(${d2x.toFixed(1)},${d2y.toFixed(1)})`, opacity: 0.35 }, svg);
        appendPieceSilhouette(ghost, "w", "P", d * 1.38);
        [["w", "P", d4x, d4y], ["b", "P", e4x, e4y]].forEach(([c, k, x, y]) => {
          const g = el("g", { transform: `translate(${x.toFixed(1)},${y.toFixed(1)})` }, svg);
          appendPieceSilhouette(g, c, k, d * 1.44);
        });
      },
    },
    promo: {
      caption:
        "Instead of aiming at a single impossible corner square, pawns promote on any of the 7 outer squares wrapping the opponent's 4×4 citadel (e8–h8–h5 for White; a4–a1–d1 for Black). Because flank pawns retain a forward edge step parallel to the upper border, a8 funnels cleanly to e8 and h1 funnels cleanly to h5 — zero dead corners.",
      render(svg) {
        const d = 26.5;
        const overlays = {};
        WHITE_PROMO.forEach((k) => {
          overlays[k] = { fill: PALETTE.gold, opacity: 0.65, stroke: PALETTE.brass, sw: 1.9 };
        });
        BLACK_PROMO.forEach((k) => {
          overlays[k] = { fill: PALETTE.terracotta, opacity: 0.54, stroke: PALETTE.crimson, sw: 1.9 };
        });
        ["0,7", "1,7", "2,7", "3,7", "7,0", "7,1", "7,2", "7,3"].forEach((k) => {
          overlays[k] = { fill: PALETTE.emeraldSoft, opacity: 0.25, stroke: PALETTE.emerald, sw: 1 };
        });
        const { sqCenter } = createDiamondBoard(svg, { x0: 260, yBottom: 468, d, overlays, prefix: "lc" });
        const [a8x, a8y] = sqCenter(0, 7);
        const [e8x, e8y] = sqCenter(4, 7);
        const [h1x, h1y] = sqCenter(7, 0);
        const [h5x, h5y] = sqCenter(7, 4);

        drawLineArrow(svg, a8x + 12, a8y - 12, e8x - 14, e8y + 14, PALETTE.emerald, "lc-arr-emerald", 3.2);
        drawLineArrow(svg, h1x - 12, h1y - 12, h5x + 14, h5y + 14, PALETTE.emerald, "lc-arr-emerald", 3.2);

        [["w", "P", a8x, a8y], ["w", "P", h1x, h1y]].forEach(([c, k, x, y]) => {
          const g = el("g", { transform: `translate(${x.toFixed(1)},${y.toFixed(1)})` }, svg);
          appendPieceSilhouette(g, c, k, d * 1.28);
        });
      },
    },
  };

  function renderLifecycle(presetKey) {
    const svg = document.getElementById("lifecycle-svg");
    const cap = document.getElementById("lifecycle-caption");
    const preset = LIFECYCLE_PRESETS[presetKey];
    if (!svg || !cap || !preset) return;
    preset.render(svg);
    cap.textContent = preset.caption;
  }

  function wireLifecycleControls() {
    document.querySelectorAll("[data-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.getAttribute("data-preset");
        document.querySelectorAll("[data-preset]").forEach((b) => {
          const active = b === btn;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-pressed", String(active));
        });
        renderLifecycle(key);
      });
    });
  }

  /* ---------------------------------------------------------------------
   * MOBILE NAV
   * ------------------------------------------------------------------- */
  function wireMobileNav() {
    const toggle = document.getElementById("nav-toggle");
    const links = document.getElementById("nav-links");
    if (!toggle || !links) return;
    toggle.addEventListener("click", () => {
      const open = links.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", String(open));
    });
    links.querySelectorAll("a").forEach((a) => {
      a.addEventListener("click", () => {
        links.classList.remove("is-open");
        toggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  /* ---------------------------------------------------------------------
   * TOP-LEVEL VIEW TABS (Rulebook & Guide | Play & D-PGN)
   * ------------------------------------------------------------------- */
  function switchAppTab(tabName, updateHash = true) {
    const isPlay = tabName === "play";
    const ruleView = document.getElementById("view-rulebook");
    const playView = document.getElementById("view-play");
    const ruleBtn = document.getElementById("tab-view-rulebook");
    const playBtn = document.getElementById("tab-view-play");
    if (!ruleView || !playView) return;

    ruleView.hidden = isPlay;
    playView.hidden = !isPlay;
    if (ruleBtn) {
      ruleBtn.classList.toggle("is-active", !isPlay);
      ruleBtn.setAttribute("aria-selected", String(!isPlay));
    }
    if (playBtn) {
      playBtn.classList.toggle("is-active", isPlay);
      playBtn.setAttribute("aria-selected", String(isPlay));
    }
    if (updateHash) {
      if (isPlay) {
        if (window.location.hash !== "#play") history.replaceState(null, "", "#play");
      } else if (window.location.hash === "#play") {
        history.replaceState(null, "", "#top");
      }
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function wireAppTabs() {
    const ruleBtn = document.getElementById("tab-view-rulebook");
    const playBtn = document.getElementById("tab-view-play");
    const heroPlayCta = document.getElementById("hero-play-cta");
    const openPlayInline = document.getElementById("btn-open-play-inline");
    const brandHome = document.getElementById("brand-home");

    if (ruleBtn) ruleBtn.addEventListener("click", () => switchAppTab("rulebook"));
    if (playBtn) playBtn.addEventListener("click", () => switchAppTab("play"));
    if (heroPlayCta) heroPlayCta.addEventListener("click", () => switchAppTab("play"));
    if (openPlayInline) openPlayInline.addEventListener("click", () => switchAppTab("play"));
    if (brandHome) {
      brandHome.addEventListener("click", (e) => {
        if (window.location.hash === "#play" || document.getElementById("view-rulebook")?.hidden) {
          e.preventDefault();
          switchAppTab("rulebook");
        }
      });
    }

    // Rulebook section links switch back to Rulebook view automatically
    document.querySelectorAll('#nav-links a[href^="#"]').forEach((a) => {
      const target = a.getAttribute("href");
      if (target && target !== "#play") {
        a.addEventListener("click", () => {
          const ruleView = document.getElementById("view-rulebook");
          if (ruleView && ruleView.hidden) {
            switchAppTab("rulebook", false);
          }
        });
      }
    });

    if (window.location.hash === "#play") {
      switchAppTab("play", false);
    }
    window.addEventListener("hashchange", () => {
      if (window.location.hash === "#play") switchAppTab("play", false);
    });
  }

  // Expose shared rendering helpers for game.js
  window.DiagonalChessUI = {
    PALETTE,
    FILES,
    RANKS,
    appendPieceSilhouette,
    isDark,
    sqName,
    parseSq,
    switchAppTab,
  };

  document.addEventListener("DOMContentLoaded", () => {
    buildHeroBoard();
    wireHeroControls();
    renderAtlas();
    wireAtlasControls();
    renderLifecycle("vanguard");
    wireLifecycleControls();
    wireMobileNav();
    wireAppTabs();
  });
})();
