import { useEffect, useRef } from "react";

const GRID = 44;
const MAX_PULSES = 14;

/**
 * Interactive Signal-Bus & Harmonic Telemetry Grid:
 * Replaces the generic 3D wireframe globe with a calm, symmetrical,
 * hardware-schematic canvas aligned to a centered 44px grid.
 *
 * - Flanking relay topologies frame the centered terminal card cleanly
 *   without competing with foreground typography.
 * - Grid intersections shimmer with a slow harmonic wave that attenuates
 *   behind the terminal panel for comfortable reading contrast.
 * - Orthogonal signal packets route across grid buses and relay nodes.
 * - Cursor movement reveals a local optical circuit mesh & grid reticle;
 *   clicking empty hero space emits a grid ripple and spawns signal traces.
 */
export default function Hero3D() {
  const mountRef = useRef(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const canvas = document.createElement("canvas");
    canvas.style.cssText = "display:block;width:100%;height:100%;";
    mount.appendChild(canvas);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let w = 0;
    let h = 0;
    let dpr = 1;
    let ox = 0;
    let oy = 0;
    let cardBox = null;
    let relays = [];
    let staticRoutes = [];
    let rafId = 0;
    let heroVisible = true;
    let tabVisible = !document.hidden;
    let disposed = false;

    const mouse = { x: -9999, y: -9999, active: false };
    const smooth = { x: -9999, y: -9999 };
    const pulses = [];
    const pings = [];
    const nodeFlashes = [];

    const hero = mount.closest("section");

    const gridToPx = (col, row) => ({
      x: ox + col * GRID,
      y: oy + row * GRID,
    });

    const pxToGrid = (px, py) => ({
      col: Math.round((px - ox) / GRID),
      row: Math.round((py - oy) / GRID),
    });

    const buildTopology = () => {
      ox = Math.round(w / 2);
      oy = Math.round(h / 2);

      const term = document.getElementById("hero-terminal");
      if (term && mount) {
        const mr = mount.getBoundingClientRect();
        const tr = term.getBoundingClientRect();
        cardBox = {
          left: tr.left - mr.left - 24,
          right: tr.right - mr.left + 24,
          top: tr.top - mr.top - 24,
          bottom: tr.bottom - mr.top + 24,
        };
      } else {
        cardBox = null;
      }

      relays = [];
      staticRoutes = [];

      // Place symmetric relay nodes in the left & right wings with a quiet gutter around the card
      const halfCols = Math.floor(w / 2 / GRID);
      const halfRows = Math.floor(h / 2 / GRID);
      const cardHalfCols = cardBox
        ? Math.ceil((cardBox.right - cardBox.left + 24) / 2 / GRID)
        : 10;

      if (halfCols - cardHalfCols >= 2) {
        const inner = cardHalfCols;
        const outer = Math.min(halfCols - 1, inner + 4);
        const mid = Math.round((inner + outer) / 2);
        const rTop = Math.max(3, Math.min(halfRows - 1, 5));
        const rLow = Math.max(2, Math.min(halfRows - 1, 4));

        const wingCoords = [
          [inner, -rTop, "GW", "top"],
          [outer, -Math.max(1, rTop - 2), "N01", "outer"],
          [mid, 0, "BUS", "inner-top"],
          [outer, rLow - 1, "N02", "outer"],
          [inner, rLow, "TX", "bottom"],
        ];

        for (const side of [-1, 1]) {
          const sideNodes = wingCoords.map(([c, r, tag, align]) => {
            const col = side * c;
            const row = r;
            const pt = gridToPx(col, row);
            return { col, row, x: pt.x, y: pt.y, side, tag, align };
          });
          relays.push(...sideNodes);

          // Strictly 90-degree orthogonal schematic bus lines connecting wing nodes
          for (let i = 0; i < sideNodes.length - 1; i++) {
            const a = sideNodes[i];
            const b = sideNodes[i + 1];
            const elbow = gridToPx(b.col, a.row);
            staticRoutes.push([a, elbow, b]);
          }
          // Outer orthogonal L-rail from GW corner down to N02
          const outerCorner = gridToPx(side * outer, -rTop);
          staticRoutes.push([sideNodes[0], outerCorner, sideNodes[3]]);
          // Inner vertical trunk linking upper GW and lower TX nodes
          staticRoutes.push([sideNodes[0], sideNodes[4]]);
        }
      }
    };

    const resize = () => {
      if (disposed) return;
      w = mount.clientWidth;
      h = Math.max(1, mount.clientHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildTopology();
    };
    resize();

    const insideCard = (x, y) => {
      if (!cardBox) return false;
      return (
        x >= cardBox.left &&
        x <= cardBox.right &&
        y >= cardBox.top &&
        y <= cardBox.bottom
      );
    };

    const spawnPulse = (originCol, originRow, dirIndex, preferredSide) => {
      const halfCols = Math.max(3, Math.floor((w - GRID * 2) / 2 / GRID));
      const halfRows = Math.max(3, Math.floor((h - GRID * 2) / 2 / GRID));
      const dirs = [
        { dx: 1, dy: 0 },
        { dx: -1, dy: 0 },
        { dx: 0, dy: 1 },
        { dx: 0, dy: -1 },
      ];

      let col = originCol;
      let row = originRow;
      if (col === undefined || row === undefined) {
        const pool =
          preferredSide !== undefined
            ? relays.filter((r) => r.side === preferredSide)
            : relays;
        if (pool.length > 0 && Math.random() < 0.78) {
          const anchor = pool[Math.floor(Math.random() * pool.length)];
          col = anchor.col;
          row = anchor.row;
        } else {
          col = Math.floor((Math.random() * 2 - 1) * halfCols);
          row = Math.floor((Math.random() * 2 - 1) * halfRows);
        }
      }

      const pt = gridToPx(col, row);
      let dIdx = dirIndex;
      if (dIdx === undefined) {
        if (Math.abs(col) > 2) dIdx = Math.random() < 0.5 ? 2 : 3;
        else dIdx = Math.floor(Math.random() * 4);
      }
      const d = dirs[dIdx];

      pulses.push({
        x: pt.x,
        y: pt.y,
        dx: d.dx,
        dy: d.dy,
        speed: 68 + Math.random() * 44,
        tail: 105 + Math.random() * 55,
        life: 0,
        maxLife: 3.8 + Math.random() * 3.0,
        nextTurn: 0.7 + Math.random() * 1.05,
        side: col < 0 ? -1 : 1,
        trail: [{ x: pt.x, y: pt.y }],
      });
    };

    for (let i = 0; i < MAX_PULSES; i++) {
      const pSeed = i / MAX_PULSES;
      spawnPulse(undefined, undefined, undefined, i % 2 === 0 ? -1 : 1);
      pulses[pulses.length - 1].life = pSeed * 2.2;
    }

    const onMouseMove = (e) => {
      const rect = mount.getBoundingClientRect();
      mouse.x = e.clientX - rect.left;
      mouse.y = e.clientY - rect.top;
      if (!mouse.active) {
        smooth.x = mouse.x;
        smooth.y = mouse.y;
        mouse.active = true;
      }
    };

    const onMouseLeave = () => {
      mouse.active = false;
    };

    const onClick = (e) => {
      if (e.target.closest?.("a, button, input, textarea")) return;
      const rect = mount.getBoundingClientRect();
      const { col, row } = pxToGrid(e.clientX - rect.left, e.clientY - rect.top);
      const snapped = gridToPx(col, row);
      pings.push({ x: snapped.x, y: snapped.y, r: 0, alpha: 0.85 });
      nodeFlashes.push({ x: snapped.x, y: snapped.y, life: 0, max: 0.7 });

      const base = Math.floor(Math.random() * 4);
      spawnPulse(col, row, base);
      spawnPulse(col, row, (base + 1) % 4);
      spawnPulse(col, row, (base + 2) % 4);
      while (pulses.length > MAX_PULSES + 5) pulses.shift();
    };

    window.addEventListener("mousemove", onMouseMove, { passive: true });
    window.addEventListener("mouseleave", onMouseLeave);
    hero?.addEventListener("click", onClick);
    window.addEventListener("resize", resize);
    document.fonts?.ready?.then(() => !disposed && buildTopology());

    const termEl = document.getElementById("hero-terminal");
    let termObserver = null;
    if (termEl && typeof ResizeObserver !== "undefined") {
      termObserver = new ResizeObserver(() => buildTopology());
      termObserver.observe(termEl);
    }

    let visObserver = null;
    if (hero && typeof IntersectionObserver !== "undefined") {
      visObserver = new IntersectionObserver(
        ([entry]) => {
          heroVisible = entry.isIntersecting;
        },
        { threshold: 0 }
      );
      visObserver.observe(hero);
    }

    const onVis = () => {
      tabVisible = !document.hidden;
    };
    document.addEventListener("visibilitychange", onVis);

    let last = performance.now();
    let elapsed = 0;

    const renderStep = (dt) => {
      elapsed += dt;

      if (mouse.active) {
        smooth.x += (mouse.x - smooth.x) * 0.09;
        smooth.y += (mouse.y - smooth.y) * 0.09;
      }

      ctx.clearRect(0, 0, w, h);

      const minCol = -Math.ceil(ox / GRID) - 1;
      const maxCol = Math.ceil((w - ox) / GRID) + 1;
      const minRow = -Math.ceil(oy / GRID) - 1;
      const maxRow = Math.ceil((h - oy) / GRID) + 1;

      // 1. Centered hairline architectural grid
      ctx.lineWidth = 1;
      ctx.strokeStyle = "rgba(0, 255, 65, 0.075)";
      ctx.beginPath();
      for (let c = minCol; c <= maxCol; c++) {
        const x = ox + c * GRID + 0.5;
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
      }
      for (let r = minRow; r <= maxRow; r++) {
        const y = oy + r * GRID + 0.5;
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
      }
      ctx.stroke();

      // 2. Flanking schematic bus routes (visible structural circuit traces)
      if (staticRoutes.length > 0) {
        ctx.lineWidth = 1.25;
        ctx.strokeStyle = "rgba(0, 255, 65, 0.2)";
        ctx.beginPath();
        for (const seg of staticRoutes) {
          ctx.moveTo(seg[0].x + 0.5, seg[0].y + 0.5);
          for (let k = 1; k < seg.length; k++) {
            ctx.lineTo(seg[k].x + 0.5, seg[k].y + 0.5);
          }
        }
        ctx.stroke();

        // Crisp elbow ticks where bus segments bend
        ctx.fillStyle = "rgba(0, 255, 65, 0.34)";
        for (const seg of staticRoutes) {
          if (seg.length === 3) {
            ctx.fillRect(seg[1].x - 1, seg[1].y - 1, 3, 3);
          }
        }
      }

      // 3. Breathing harmonic lattice + cursor optical mesh + click ripple wave
      const cursorR = 200;
      for (let c = minCol; c <= maxCol; c++) {
        const x = ox + c * GRID;
        for (let r = minRow; r <= maxRow; r++) {
          const y = oy + r * GRID;

          const wv =
            0.5 +
            0.28 *
              Math.sin(c * 0.36 + elapsed * 0.55) *
              Math.cos(r * 0.32 - elapsed * 0.42) +
            0.22 * Math.sin((c - r) * 0.24 + elapsed * 0.35);

          const behindCard = insideCard(x, y);
          let alpha = behindCard ? 0.04 + wv * 0.05 : 0.12 + wv * 0.36;
          let size = !behindCard && wv > 0.72 ? 2.6 : 1.6;

          for (const pg of pings) {
            const d = Math.hypot(x - pg.x, y - pg.y);
            const band = Math.abs(d - pg.r);
            if (band < 48) {
              const boost = (1 - band / 48) * pg.alpha;
              alpha = Math.min(0.95, alpha + boost * 0.72);
              size = Math.max(size, 1.8 + boost * 2.1);
            }
          }

          let cursorBoost = 0;
          if (mouse.active) {
            const dc = Math.hypot(x - smooth.x, y - smooth.y);
            if (dc < cursorR) {
              cursorBoost = Math.pow(1 - dc / cursorR, 1.7);
              alpha = Math.min(
                0.95,
                alpha + cursorBoost * (behindCard ? 0.28 : 0.65)
              );
              size = Math.max(size, 1.6 + cursorBoost * 1.9);

              if (!behindCard && cursorBoost > 0.14) {
                const linkA = cursorBoost * 0.34;
                ctx.strokeStyle = `rgba(0, 255, 65, ${linkA})`;
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(x + 0.5, y + 0.5);
                ctx.lineTo(x + GRID + 0.5, y + 0.5);
                ctx.moveTo(x + 0.5, y + 0.5);
                ctx.lineTo(x + 0.5, y + GRID + 0.5);
                ctx.stroke();
              }
            }
          }

          ctx.fillStyle =
            cursorBoost > 0.42
              ? `rgba(195, 255, 210, ${alpha})`
              : `rgba(0, 255, 65, ${alpha})`;
          ctx.fillRect(x - size * 0.5 + 0.5, y - size * 0.5 + 0.5, size, size);

          if (!behindCard && (wv > 0.78 || cursorBoost > 0.48)) {
            const tickA = Math.max(cursorBoost * 0.45, (wv - 0.78) * 1.35);
            ctx.strokeStyle = `rgba(0, 255, 65, ${Math.min(0.45, tickA)})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(x - 4, y + 0.5);
            ctx.lineTo(x + 5, y + 0.5);
            ctx.moveTo(x + 0.5, y - 4);
            ctx.lineTo(x + 0.5, y + 5);
            ctx.stroke();
          }
        }
      }

      // 4. Flanking infrastructure relay anchor nodes
      ctx.font = '9px "JetBrains Mono", ui-monospace, monospace';
      for (let i = 0; i < relays.length; i++) {
        const rn = relays[i];
        const pulse = 0.5 + 0.5 * Math.sin(elapsed * 1.5 + i * 0.9);
        const halo = ctx.createRadialGradient(rn.x, rn.y, 0, rn.x, rn.y, 16);
        halo.addColorStop(0, `rgba(0, 255, 65, ${0.12 + pulse * 0.1})`);
        halo.addColorStop(1, "rgba(0, 255, 65, 0)");
        ctx.fillStyle = halo;
        ctx.fillRect(rn.x - 16, rn.y - 16, 32, 32);

        ctx.strokeStyle = `rgba(0, 255, 65, ${0.36 + pulse * 0.24})`;
        ctx.lineWidth = 1.1;
        ctx.strokeRect(rn.x - 5.5, rn.y - 5.5, 12, 12);
        ctx.fillStyle = `rgba(180, 255, 205, ${0.52 + pulse * 0.36})`;
        ctx.fillRect(rn.x - 1.5, rn.y - 1.5, 4, 4);

        if (rn.tag) {
          let tx = rn.x;
          let ty = rn.y + 3;
          let align = "center";
          if (rn.align === "top") {
            ty = rn.y - 11;
          } else if (rn.align === "bottom") {
            ty = rn.y + 18;
          } else if (rn.align === "outer") {
            align = rn.side < 0 ? "right" : "left";
            tx = rn.side < 0 ? rn.x - 11 : rn.x + 12;
          } else {
            align = rn.side < 0 ? "left" : "right";
            tx = rn.side < 0 ? rn.x + 11 : rn.x - 10;
            ty = rn.y - 9;
          }
          ctx.textAlign = align;
          ctx.lineWidth = 3.5;
          ctx.strokeStyle = "rgba(10, 10, 10, 0.9)";
          ctx.strokeText(rn.tag, tx, ty);
          ctx.fillStyle = `rgba(0, 255, 65, ${0.46 + pulse * 0.18})`;
          ctx.fillText(rn.tag, tx, ty);
        }
      }
      ctx.textAlign = "left";

      // 5. Cursor optical glow + snapped grid reticle + grid coordinates
      if (mouse.active) {
        const grad = ctx.createRadialGradient(
          smooth.x,
          smooth.y,
          0,
          smooth.x,
          smooth.y,
          cursorR
        );
        grad.addColorStop(0, "rgba(0, 255, 65, 0.08)");
        grad.addColorStop(0.55, "rgba(0, 255, 65, 0.025)");
        grad.addColorStop(1, "rgba(0, 255, 65, 0)");
        ctx.fillStyle = grad;
        ctx.fillRect(
          smooth.x - cursorR,
          smooth.y - cursorR,
          cursorR * 2,
          cursorR * 2
        );

        const g = pxToGrid(smooth.x, smooth.y);
        const sn = gridToPx(g.col, g.row);
        if (!insideCard(sn.x, sn.y)) {
          ctx.strokeStyle = "rgba(0, 255, 65, 0.5)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(sn.x - 7, sn.y + 0.5);
          ctx.lineTo(sn.x + 8, sn.y + 0.5);
          ctx.moveTo(sn.x + 0.5, sn.y - 7);
          ctx.lineTo(sn.x + 0.5, sn.y + 8);
          ctx.stroke();

          const colTag = (g.col >= 0 ? "+" : "") + String(g.col);
          const rowTag = (g.row >= 0 ? "+" : "") + String(g.row);
          const label = `[${colTag},${rowTag}]`;
          const flipLeft = sn.x > w - 110;
          ctx.textAlign = flipLeft ? "right" : "left";
          const lx = flipLeft ? sn.x - 10 : sn.x + 10;
          const ly = sn.y - 10;
          ctx.font = '10px "JetBrains Mono", ui-monospace, monospace';
          ctx.lineWidth = 3.5;
          ctx.strokeStyle = "rgba(10, 10, 10, 0.92)";
          ctx.strokeText(label, lx, ly);
          ctx.fillStyle = "rgba(140, 255, 175, 0.72)";
          ctx.fillText(label, lx, ly);
          ctx.textAlign = "left";
        }
      }

      // 6. Click telemetry pings & node junction flashes
      for (let i = pings.length - 1; i >= 0; i--) {
        const pg = pings[i];
        pg.r += 230 * dt;
        pg.alpha -= 0.78 * dt;
        if (pg.alpha <= 0) {
          pings.splice(i, 1);
          continue;
        }
        ctx.strokeStyle = `rgba(0, 255, 65, ${pg.alpha * 0.42})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(pg.x + 0.5, pg.y + 0.5, pg.r, 0, Math.PI * 2);
        ctx.stroke();
      }

      for (let i = nodeFlashes.length - 1; i >= 0; i--) {
        const nf = nodeFlashes[i];
        nf.life += dt;
        if (nf.life >= nf.max) {
          nodeFlashes.splice(i, 1);
          continue;
        }
        const k = nf.life / nf.max;
        const r = 4 + k * 10;
        const a = (1 - k) * 0.55;
        ctx.strokeStyle = `rgba(180, 255, 200, ${a})`;
        ctx.lineWidth = 1;
        ctx.strokeRect(nf.x - r + 0.5, nf.y - r + 0.5, r * 2, r * 2);
      }

      // 7. Orthogonal signal-bus packets
      for (let i = pulses.length - 1; i >= 0; i--) {
        const p = pulses[i];
        p.life += dt;
        p.nextTurn -= dt;

        const prevX = p.x;
        const prevY = p.y;
        p.x += p.dx * p.speed * dt;
        p.y += p.dy * p.speed * dt;

        if (p.nextTurn <= 0) {
          const curG = pxToGrid(p.x, p.y);
          const crossed =
            (p.dx !== 0 &&
              Math.floor((prevX - ox) / GRID) !==
                Math.floor((p.x - ox) / GRID)) ||
            (p.dy !== 0 &&
              Math.floor((prevY - oy) / GRID) !==
                Math.floor((p.y - oy) / GRID));

          if (crossed) {
            const snapPt = gridToPx(curG.col, curG.row);
            p.x = snapPt.x;
            p.y = snapPt.y;
            p.trail.push({ x: p.x, y: p.y });
            if (p.trail.length > 10) p.trail.shift();

            if (!insideCard(p.x, p.y)) {
              nodeFlashes.push({ x: p.x, y: p.y, life: 0, max: 0.45 });
            }

            if (p.dx !== 0) {
              p.dx = 0;
              p.dy = Math.random() < 0.5 ? 1 : -1;
            } else {
              p.dy = 0;
              p.dx = Math.random() < 0.5 ? 1 : -1;
            }
            p.nextTurn = 0.7 + Math.random() * 1.25;
          }
        }

        const fadeIn = Math.min(1, p.life / 0.45);
        const fadeOut = Math.min(1, Math.max(0, (p.maxLife - p.life) / 0.75));
        const cardDim = insideCard(p.x, p.y) ? 0.22 : 1;
        const alpha = fadeIn * fadeOut * cardDim;

        if (
          p.life >= p.maxLife ||
          p.x < GRID ||
          p.x > w - GRID ||
          p.y < GRID ||
          p.y > h - GRID
        ) {
          const respSide = p.side ?? (Math.random() < 0.5 ? -1 : 1);
          pulses.splice(i, 1);
          if (pulses.length < MAX_PULSES) {
            spawnPulse(undefined, undefined, undefined, respSide);
          }
          continue;
        }

        const pts = [...p.trail, { x: p.x, y: p.y }];
        let rem = p.tail;
        ctx.lineWidth = 2.2;
        for (let j = pts.length - 1; j > 0 && rem > 0; j--) {
          const a = pts[j];
          const b = pts[j - 1];
          const segLen = Math.hypot(a.x - b.x, a.y - b.y);
          if (segLen < 0.5) continue;
          const use = Math.min(segLen, rem);
          const tx = a.x + ((b.x - a.x) / segLen) * use;
          const ty = a.y + ((b.y - a.y) / segLen) * use;

          const segAlpha = (rem / p.tail) * 0.88 * alpha;
          const g = ctx.createLinearGradient(a.x, a.y, tx, ty);
          g.addColorStop(0, `rgba(0, 255, 65, ${segAlpha})`);
          g.addColorStop(1, "rgba(0, 255, 65, 0)");
          ctx.strokeStyle = g;
          ctx.beginPath();
          ctx.moveTo(a.x + 0.5, a.y + 0.5);
          ctx.lineTo(tx + 0.5, ty + 0.5);
          ctx.stroke();

          rem -= segLen;
        }

        const halo = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 14);
        halo.addColorStop(0, `rgba(0, 255, 65, ${0.4 * alpha})`);
        halo.addColorStop(1, "rgba(0, 255, 65, 0)");
        ctx.fillStyle = halo;
        ctx.fillRect(p.x - 14, p.y - 14, 28, 28);

        ctx.fillStyle = `rgba(225, 255, 232, ${0.95 * alpha})`;
        ctx.fillRect(p.x - 1.5, p.y - 1.5, 4, 4);
      }

      if (hero) {
        const rect = hero.getBoundingClientRect();
        const fade = Math.min(
          1,
          Math.max(0, 1 - -rect.top / (rect.height * 0.7))
        );
        mount.style.opacity = String(fade);
      }
    };

    const frame = (now) => {
      rafId = requestAnimationFrame(frame);
      if (!heroVisible || !tabVisible) {
        last = now;
        return;
      }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      renderStep(dt);
    };

    renderStep(0);
    rafId = requestAnimationFrame(frame);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      termObserver?.disconnect();
      visObserver?.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseleave", onMouseLeave);
      hero?.removeEventListener("click", onClick);
      window.removeEventListener("resize", resize);
      if (canvas.parentNode === mount) {
        mount.removeChild(canvas);
      }
    };
  }, []);

  return (
    <div
      ref={mountRef}
      className="absolute inset-0 pointer-events-none"
      style={{
        maskImage:
          "radial-gradient(ellipse 98% 92% at 50% 48%, black 72%, transparent 100%)",
        WebkitMaskImage:
          "radial-gradient(ellipse 98% 92% at 50% 48%, black 72%, transparent 100%)",
      }}
      aria-hidden="true"
    />
  );
}

