/* ==========================================================================
   BLACKWATER — procedural textures and surface materials
   ========================================================================== */

(function () {
  "use strict";

  const T = THREE;

  function rng(seed) {
    let s = (seed >>> 0) || 1;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function makeTex(w, h, draw, opts) {
    const o = opts || {};
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const g = canvas.getContext("2d");
    draw(g, w, h);
    const tex = new T.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = o.clamp ? T.ClampToEdgeWrapping : T.RepeatWrapping;
    if (o.rx || o.ry) tex.repeat.set(o.rx || 1, o.ry || 1);
    tex.encoding = T.sRGBEncoding;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  }

  function speckle(g, w, h, rnd, alpha, count) {
    const n = count || 5000;
    for (let i = 0; i < n; i++) {
      const light = rnd() > 0.5;
      g.fillStyle = light
        ? "rgba(255,245,225," + (alpha * rnd()).toFixed(3) + ")"
        : "rgba(0,0,0," + (alpha * rnd()).toFixed(3) + ")";
      const s = 1 + rnd() * 2.2;
      g.fillRect(rnd() * w, rnd() * h, s, s);
    }
  }

  function stain(g, x, y, r, color, alpha) {
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, "rgba(" + color + "," + alpha + ")");
    grad.addColorStop(0.55, "rgba(" + color + "," + (alpha * 0.45).toFixed(3) + ")");
    grad.addColorStop(1, "rgba(" + color + ",0)");
    g.fillStyle = grad;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }

  /* ---------------------------------------------------------------------- */
  /* Wallpaper                                                              */
  /* ---------------------------------------------------------------------- */

  function wallpaperTex(seed) {
    const rnd = rng(seed);
    return makeTex(512, 512, function (g, w, h) {
      const grad = g.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, "#544b3c");
      grad.addColorStop(0.55, "#4a4235");
      grad.addColorStop(1, "#40382d");
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);

      // Stripes
      for (let x = 0; x < w; x += 64) {
        g.fillStyle = "rgba(15,13,10,0.10)";
        g.fillRect(x, 0, 20, h);
        g.fillStyle = "rgba(205,188,155,0.025)";
        g.fillRect(x + 30, 0, 3, h);
      }

      // Damask motif
      function motif(cx, cy, s) {
        g.save();
        g.translate(cx, cy);
        g.strokeStyle = "rgba(203,187,151,0.085)";
        g.fillStyle = "rgba(203,187,151,0.045)";
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(0, -s);
        g.quadraticCurveTo(s * 0.5, -s * 0.35, 0, 0);
        g.quadraticCurveTo(-s * 0.5, -s * 0.35, 0, -s);
        g.fill();
        g.stroke();
        for (let i = 0; i < 4; i++) {
          g.save();
          g.rotate((i * Math.PI) / 2 + Math.PI / 4);
          g.beginPath();
          g.ellipse(0, -s * 0.62, s * 0.22, s * 0.46, 0, 0, Math.PI * 2);
          g.stroke();
          g.restore();
        }
        g.beginPath();
        g.moveTo(0, s * 0.95);
        g.quadraticCurveTo(s * 0.55, s * 0.45, 0, s * 0.1);
        g.quadraticCurveTo(-s * 0.55, s * 0.45, 0, s * 0.95);
        g.stroke();
        g.beginPath();
        g.arc(0, 0, s * 0.16, 0, Math.PI * 2);
        g.stroke();
        g.restore();
      }

      for (let row = -1; row < 5; row++) {
        for (let col = -1; col < 6; col++) {
          const cx = col * 128 + (row % 2 === 0 ? 64 : 0);
          const cy = row * 128 + 56;
          motif(cx, cy, 36);
        }
      }

      // Damp and age
      for (let i = 0; i < 7; i++) {
        stain(g, rnd() * w, rnd() * h, 50 + rnd() * 100, "22,24,16", 0.2 + rnd() * 0.18);
      }
      for (let i = 0; i < 5; i++) {
        const x = rnd() * w;
        const ww = 8 + rnd() * 20;
        const lg = g.createLinearGradient(0, 0, 0, h * (0.4 + rnd() * 0.5));
        lg.addColorStop(0, "rgba(15,18,12,0.28)");
        lg.addColorStop(1, "rgba(15,18,12,0)");
        g.fillStyle = lg;
        g.fillRect(x, 0, ww, h);
      }
      speckle(g, w, h, rnd, 0.07, 6500);
    });
  }

  /* ---------------------------------------------------------------------- */
  /* Woods and tiles                                                        */
  /* ---------------------------------------------------------------------- */

  function woodFloorTex(seed) {
    const rnd = rng(seed);
    return makeTex(512, 512, function (g, w, h) {
      g.fillStyle = "#2f2118";
      g.fillRect(0, 0, w, h);
      const rows = 6;
      const ph = h / rows;
      for (let r = 0; r < rows; r++) {
        const y = r * ph;
        const shade = 0.88 + rnd() * 0.2;
        const base = Math.floor(52 * shade);
        g.fillStyle = "rgb(" + (base + 7) + "," + (base - 6) + "," + (Math.max(10, base - 17)) + ")";
        g.fillRect(0, y, w, ph);
        // grain
        for (let i = 0; i < 16; i++) {
          const gy = y + rnd() * ph;
          g.strokeStyle = rnd() > 0.5 ? "rgba(15,9,5,0.2)" : "rgba(180,130,85,0.06)";
          g.lineWidth = 0.7 + rnd() * 1.4;
          g.beginPath();
          g.moveTo(0, gy);
          g.bezierCurveTo(w * 0.3, gy + (rnd() - 0.5) * 12, w * 0.65, gy + (rnd() - 0.5) * 12, w, gy + (rnd() - 0.5) * 6);
          g.stroke();
        }
        // knots
        for (let k = 0; k < 2; k++) {
          const kx = rnd() * w;
          const ky = y + 12 + rnd() * (ph - 24);
          for (let ring = 0; ring < 4; ring++) {
            g.strokeStyle = "rgba(12,7,4,0.28)";
            g.lineWidth = 1;
            g.beginPath();
            g.ellipse(kx, ky, 4 + ring * 4, 2 + ring * 2, 0, 0, Math.PI * 2);
            g.stroke();
          }
        }
        // plank seam
        g.fillStyle = "rgba(8,5,3,0.72)";
        g.fillRect(0, y, w, 2);
        g.fillStyle = "rgba(200,160,115,0.04)";
        g.fillRect(0, y + 2, w, 1);
        // staggered end joints
        const joints = 1 + rnd() * 2;
        for (let j = 0; j < joints; j++) {
          const jx = rnd() * w;
          g.fillStyle = "rgba(8,5,3,0.65)";
          g.fillRect(jx, y, 2, ph);
          g.fillStyle = "rgba(20,16,12,0.8)";
          g.beginPath();
          g.arc(jx + 12, y + 10, 1.6, 0, Math.PI * 2);
          g.arc(jx - 10, y + ph - 10, 1.6, 0, Math.PI * 2);
          g.fill();
        }
      }
      for (let i = 0; i < 6; i++) stain(g, rnd() * w, rnd() * h, 40 + rnd() * 80, "8,6,4", 0.25);
      speckle(g, w, h, rnd, 0.09, 5000);
    }, { rx: 3.5, ry: 3.5 });
  }

  function woodPlainTex(seed) {
    const rnd = rng(seed);
    return makeTex(256, 256, function (g, w, h) {
      const grad = g.createLinearGradient(0, 0, w, 0);
      grad.addColorStop(0, "#2c2018");
      grad.addColorStop(0.5, "#39291e");
      grad.addColorStop(1, "#251a13");
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 70; i++) {
        const x = rnd() * w;
        g.strokeStyle = rnd() > 0.5 ? "rgba(10,6,4,0.22)" : "rgba(190,140,95,0.055)";
        g.lineWidth = 0.7 + rnd() * 1.6;
        g.beginPath();
        g.moveTo(x, 0);
        g.bezierCurveTo(x + (rnd() - 0.5) * 16, h * 0.3, x + (rnd() - 0.5) * 16, h * 0.7, x + (rnd() - 0.5) * 8, h);
        g.stroke();
      }
      speckle(g, w, h, rnd, 0.08, 2200);
    });
  }

  function tileTex(c1, c2, grout, seed) {
    const rnd = rng(seed);
    return makeTex(512, 512, function (g, w, h) {
      g.fillStyle = grout;
      g.fillRect(0, 0, w, h);
      const n = 4;
      const s = w / n;
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          g.fillStyle = (r + c) % 2 === 0 ? c1 : c2;
          g.fillRect(c * s + 2, r * s + 2, s - 4, s - 4);
          const grad = g.createLinearGradient(c * s, r * s, (c + 1) * s, (r + 1) * s);
          grad.addColorStop(0, "rgba(255,255,255,0.05)");
          grad.addColorStop(1, "rgba(0,0,0,0.14)");
          g.fillStyle = grad;
          g.fillRect(c * s + 2, r * s + 2, s - 4, s - 4);
          // hairline cracks
          if (rnd() < 0.4) {
            g.strokeStyle = "rgba(20,18,15,0.35)";
            g.lineWidth = 1;
            let x = c * s + 12 + rnd() * (s - 24);
            let y = r * s + 12 + rnd() * (s - 24);
            g.beginPath();
            g.moveTo(x, y);
            for (let k = 0; k < 4; k++) {
              x += (rnd() - 0.5) * 34;
              y += (rnd() - 0.5) * 34;
              g.lineTo(x, y);
            }
            g.stroke();
          }
        }
      }
      // grime
      for (let i = 0; i < 8; i++) stain(g, rnd() * w, rnd() * h, 30 + rnd() * 70, "20,22,16", 0.22);
      speckle(g, w, h, rnd, 0.08, 4200);
    }, { rx: 2, ry: 2 });
  }

  function plasterTex(seed) {
    const rnd = rng(seed);
    return makeTex(512, 512, function (g, w, h) {
      g.fillStyle = "#6f695c";
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 26; i++) {
        stain(g, rnd() * w, rnd() * h, 35 + rnd() * 90, rnd() > 0.5 ? "40,36,28" : "150,140,118", 0.12 + rnd() * 0.1);
      }
      // cracks
      g.strokeStyle = "rgba(20,17,13,0.4)";
      g.lineWidth = 1;
      for (let i = 0; i < 9; i++) {
        let x = rnd() * w;
        let y = rnd() * h;
        g.beginPath();
        g.moveTo(x, y);
        for (let k = 0; k < 8; k++) {
          x += (rnd() - 0.5) * 55;
          y += 8 + rnd() * 28;
          g.lineTo(x, y);
        }
        g.stroke();
      }
      speckle(g, w, h, rnd, 0.07, 4500);
    }, { rx: 2.5, ry: 2.5 });
  }

  /* ---------------------------------------------------------------------- */
  /* Stone / concrete                                                       */
  /* ---------------------------------------------------------------------- */

  function concreteTex(seed) {
    const rnd = rng(seed);
    return makeTex(512, 512, function (g, w, h) {
      g.fillStyle = "#484943";
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 40; i++) {
        stain(g, rnd() * w, rnd() * h, 30 + rnd() * 100, rnd() > 0.45 ? "20,22,20" : "125,126,112", 0.14 + rnd() * 0.14);
      }
      // cracks
      g.strokeStyle = "rgba(12,12,10,0.55)";
      for (let i = 0; i < 7; i++) {
        let x = rnd() * w;
        let y = rnd() * h;
        g.lineWidth = 1 + rnd();
        g.beginPath();
        g.moveTo(x, y);
        for (let k = 0; k < 10; k++) {
          x += (rnd() - 0.5) * 65;
          y += (rnd() - 0.5) * 55;
          g.lineTo(x, y);
        }
        g.stroke();
      }
      // damp streaks
      for (let i = 0; i < 6; i++) {
        const x = rnd() * w;
        const lg = g.createLinearGradient(0, 0, 0, h);
        lg.addColorStop(0, "rgba(10,14,10,0.3)");
        lg.addColorStop(1, "rgba(10,14,10,0)");
        g.fillStyle = lg;
        g.fillRect(x, 0, 12 + rnd() * 28, h);
      }
      speckle(g, w, h, rnd, 0.1, 6000);
    }, { rx: 4, ry: 4 });
  }

  function stoneTex(seed) {
    const rnd = rng(seed);
    return makeTex(512, 512, function (g, w, h) {
      g.fillStyle = "#1e1e1a";
      g.fillRect(0, 0, w, h);
      const bh = 86;
      const bw = 128;
      let row = 0;
      for (let y = -10; y < h + bh; y += bh, row++) {
        const off = row % 2 === 0 ? 0 : -bw / 2;
        for (let x = off; x < w + bw; x += bw) {
          const shade = 0.82 + rnd() * 0.32;
          const r = Math.floor(78 * shade);
          const gg = Math.floor(77 * shade);
          const b = Math.floor(68 * shade);
          g.fillStyle = "rgb(" + r + "," + gg + "," + b + ")";
          g.fillRect(x + 3, y + 3, bw - 6, bh - 6);
          const grad = g.createLinearGradient(x, y, x, y + bh);
          grad.addColorStop(0, "rgba(255,255,255,0.07)");
          grad.addColorStop(0.45, "rgba(0,0,0,0)");
          grad.addColorStop(1, "rgba(0,0,0,0.25)");
          g.fillStyle = grad;
          g.fillRect(x + 3, y + 3, bw - 6, bh - 6);
          // chisel marks
          for (let k = 0; k < 4; k++) {
            g.strokeStyle = "rgba(0,0,0,0.16)";
            g.lineWidth = 1;
            g.beginPath();
            const sx = x + 10 + rnd() * (bw - 20);
            const sy = y + 10 + rnd() * (bh - 20);
            g.moveTo(sx, sy);
            g.lineTo(sx + (rnd() - 0.5) * 30, sy + (rnd() - 0.5) * 16);
            g.stroke();
          }
        }
      }
      for (let i = 0; i < 10; i++) {
        const x = rnd() * w;
        const lg = g.createLinearGradient(0, 0, 0, h * (0.4 + rnd() * 0.6));
        lg.addColorStop(0, "rgba(8,12,8,0.42)");
        lg.addColorStop(1, "rgba(8,12,8,0)");
        g.fillStyle = lg;
        g.fillRect(x, 0, 10 + rnd() * 30, h);
      }
      for (let i = 0; i < 12; i++) stain(g, rnd() * w, rnd() * h, 30 + rnd() * 70, "12,20,12", 0.3);
      speckle(g, w, h, rnd, 0.09, 5000);
    }, { rx: 2.5, ry: 1.6 });
  }

  /* ---------------------------------------------------------------------- */
  /* Rugs, cloth, paper, mirrors                                            */
  /* ---------------------------------------------------------------------- */

  function rugTex(seed, palette) {
    const rnd = rng(seed);
    const p = palette || { field: "#472320", border: "#6d5433", accent: "#a58b58", dark: "#1f1512" };
    return makeTex(512, 512, function (g, w, h) {
      g.fillStyle = p.field;
      g.fillRect(0, 0, w, h);

      // outer border
      g.strokeStyle = p.border;
      g.lineWidth = 34;
      g.strokeRect(28, 28, w - 56, h - 56);
      g.strokeStyle = p.accent;
      g.lineWidth = 3;
      g.strokeRect(52, 52, w - 104, h - 104);
      g.strokeStyle = p.dark;
      g.lineWidth = 8;
      g.strokeRect(62, 62, w - 124, h - 124);
      g.strokeStyle = p.accent;
      g.lineWidth = 2;
      g.strokeRect(72, 72, w - 144, h - 144);

      // border motifs
      g.fillStyle = p.accent;
      for (let i = 0; i < 18; i++) {
        const t = 80 + i * 20;
        [t, h - t].forEach(function (yy) {
          g.save();
          g.translate(t - 30, yy);
          g.rotate(Math.PI / 4);
          g.fillRect(-4, -4, 8, 8);
          g.restore();
        });
        [t, w - t].forEach(function (xx) {
          g.save();
          g.translate(xx, t - 30);
          g.rotate(Math.PI / 4);
          g.fillRect(-4, -4, 8, 8);
          g.restore();
        });
      }

      // central medallion
      g.save();
      g.translate(w / 2, h / 2);
      for (let r = 152; r > 20; r -= 30) {
        g.save();
        g.rotate(Math.PI / 4);
        g.strokeStyle = r % 60 === 32 ? p.accent : p.border;
        g.lineWidth = 4;
        g.strokeRect(-r * 0.72, -r * 0.72, r * 1.44, r * 1.44);
        g.restore();
      }
      g.fillStyle = p.border;
      g.beginPath();
      g.arc(0, 0, 76, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = p.field;
      g.beginPath();
      g.arc(0, 0, 56, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = p.accent;
      g.lineWidth = 3;
      for (let i = 0; i < 8; i++) {
        g.save();
        g.rotate((i * Math.PI) / 4);
        g.beginPath();
        g.ellipse(0, -42, 10, 24, 0, 0, Math.PI * 2);
        g.stroke();
        g.restore();
      }
      g.restore();

      // corner motifs
      [[108, 108], [w - 108, 108], [108, h - 108], [w - 108, h - 108]].forEach(function (c) {
        g.save();
        g.translate(c[0], c[1]);
        g.rotate(Math.PI / 4);
        g.strokeStyle = p.accent;
        g.lineWidth = 3;
        g.strokeRect(-26, -26, 52, 52);
        g.fillStyle = p.border;
        g.fillRect(-10, -10, 20, 20);
        g.restore();
      });

      // wear and fade
      for (let i = 0; i < 14; i++) stain(g, rnd() * w, rnd() * h, 30 + rnd() * 80, "15,10,8", 0.18);
      for (let i = 0; i < 10; i++) stain(g, rnd() * w, rnd() * h, 20 + rnd() * 60, "215,200,170", 0.07);
      // weave
      g.globalAlpha = 0.08;
      for (let y = 0; y < h; y += 4) {
        g.fillStyle = y % 8 === 0 ? "#000" : "#fff";
        g.fillRect(0, y, w, 1);
      }
      g.globalAlpha = 1;
      speckle(g, w, h, rnd, 0.1, 7000);
    }, { clamp: true });
  }

  function clothTex(seed) {
    const rnd = rng(seed);
    return makeTex(256, 256, function (g, w, h) {
      g.fillStyle = "#c9c4b8";
      g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 3) {
        g.fillStyle = "rgba(0,0,0,0.06)";
        g.fillRect(0, y, w, 1);
      }
      for (let x = 0; x < w; x += 3) {
        g.fillStyle = "rgba(255,255,255,0.04)";
        g.fillRect(x, 0, 1, h);
      }
      for (let i = 0; i < 20; i++) stain(g, rnd() * w, rnd() * h, 15 + rnd() * 40, "40,30,20", 0.12);
      speckle(g, w, h, rnd, 0.08, 1500);
    }, { rx: 2, ry: 2 });
  }

  function paperTex(seed, withWriting) {
    const rnd = rng(seed);
    return makeTex(256, 320, function (g, w, h) {
      const grad = g.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, "#d8cbaa");
      grad.addColorStop(0.5, "#cbbd9b");
      grad.addColorStop(1, "#d3c4a2");
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
      stain(g, rnd() * w, rnd() * h, 80, "90,65,30", 0.16);
      stain(g, w - rnd() * 60, h - rnd() * 60, 70, "70,50,25", 0.14);
      if (withWriting) {
        g.strokeStyle = "rgba(45,36,25,0.62)";
        g.lineWidth = 2;
        for (let line = 0; line < 11; line++) {
          const y = 58 + line * 21;
          if (line === 4) continue;
          let x = 28 + (line === 0 ? 30 : 0);
          const end = w - 28 - rnd() * 55;
          g.beginPath();
          g.moveTo(x, y);
          while (x < end) {
            x += 5 + rnd() * 8;
            g.lineTo(x, y + (rnd() - 0.5) * 4);
          }
          g.stroke();
        }
      }
      g.strokeStyle = "rgba(70,55,35,0.25)";
      g.lineWidth = 1;
      g.strokeRect(6, 6, w - 12, h - 12);
      speckle(g, w, h, rnd, 0.06, 1200);
    }, { clamp: true });
  }

  function mirrorTex(seed) {
    const rnd = rng(seed);
    return makeTex(256, 384, function (g, w, h) {
      const grad = g.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, "#162024");
      grad.addColorStop(0.5, "#0c1215");
      grad.addColorStop(1, "#1a2224");
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
      // faint reflected room shapes
      g.fillStyle = "rgba(90,110,115,0.08)";
      g.fillRect(w * 0.28, h * 0.45, w * 0.44, h * 0.55);
      g.fillStyle = "rgba(170,195,195,0.05)";
      g.beginPath();
      g.ellipse(w * 0.48, h * 0.34, w * 0.14, h * 0.2, 0, 0, Math.PI * 2);
      g.fill();
      // dark figure suggestion
      g.fillStyle = "rgba(0,0,0,0.24)";
      g.beginPath();
      g.ellipse(w * 0.51, h * 0.62, w * 0.16, h * 0.28, 0, 0, Math.PI * 2);
      g.fill();
      // silvering spots
      for (let i = 0; i < 26; i++) {
        g.fillStyle = "rgba(170,170,150," + (0.03 + rnd() * 0.09).toFixed(3) + ")";
        g.beginPath();
        g.arc(rnd() * w, rnd() * h, 2 + rnd() * 9, 0, Math.PI * 2);
        g.fill();
      }
      speckle(g, w, h, rnd, 0.08, 1200);
    }, { clamp: true });
  }

  /* ---------------------------------------------------------------------- */
  /* Portraits                                                              */
  /* ---------------------------------------------------------------------- */

  function portraitTex(seed, variant) {
    const rnd = rng(seed);
    return makeTex(400, 520, function (g, w, h) {
      // background
      const palettes = [
        { a: "#2d2a20", b: "#171510", skin: "#b7a88a", hair: "#1b1713", cloth: "#1b1d1a" },
        { a: "#2a2622", b: "#14110f", skin: "#c2b194", hair: "#3a2b1e", cloth: "#2a1a1c" },
        { a: "#262b27", b: "#101512", skin: "#ab9d83", hair: "#807564", cloth: "#15191a" }
      ];
      const pal = palettes[variant % palettes.length];
      const bg = g.createRadialGradient(w * 0.5, h * 0.38, 10, w * 0.5, h * 0.5, h * 0.7);
      bg.addColorStop(0, pal.a);
      bg.addColorStop(1, pal.b);
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);

      // shoulders / high collar
      g.fillStyle = pal.cloth;
      g.beginPath();
      g.moveTo(w * 0.08, h);
      g.quadraticCurveTo(w * 0.16, h * 0.7, w * 0.36, h * 0.63);
      g.lineTo(w * 0.64, h * 0.63);
      g.quadraticCurveTo(w * 0.84, h * 0.7, w * 0.92, h);
      g.closePath();
      g.fill();
      g.fillStyle = "rgba(210,200,175,0.12)";
      g.beginPath();
      g.moveTo(w * 0.36, h * 0.63);
      g.lineTo(w * 0.5, h * 0.72);
      g.lineTo(w * 0.64, h * 0.63);
      g.lineTo(w * 0.58, h * 0.86);
      g.lineTo(w * 0.42, h * 0.86);
      g.closePath();
      g.fill();

      // neck
      g.fillStyle = pal.skin;
      g.globalAlpha = 0.82;
      g.fillRect(w * 0.43, h * 0.5, w * 0.14, h * 0.17);
      g.globalAlpha = 1;

      // face
      g.save();
      g.translate(w * 0.5, h * 0.4);
      const skinGrad = g.createRadialGradient(-14, -26, 8, 0, 0, 150);
      skinGrad.addColorStop(0, "#d3c4a6");
      skinGrad.addColorStop(0.55, pal.skin);
      skinGrad.addColorStop(1, "#6b6050");
      g.fillStyle = skinGrad;
      g.beginPath();
      g.ellipse(0, 0, 78, variant === 1 ? 100 : 108, 0, 0, Math.PI * 2);
      g.fill();

      // hair
      g.fillStyle = pal.hair;
      g.beginPath();
      g.ellipse(0, -70, 92, 70, 0, Math.PI, Math.PI * 2);
      g.quadraticCurveTo(92, -10, 76, 20);
      g.quadraticCurveTo(70, -44, 34, -58);
      g.quadraticCurveTo(0, -48, -36, -60);
      g.quadraticCurveTo(-74, -44, -78, 22);
      g.quadraticCurveTo(-92, -10, -92, -70);
      g.fill();
      if (variant === 1) {
        g.beginPath();
        g.ellipse(0, -104, 54, 36, 0, 0, Math.PI * 2);
        g.fill();
      }
      if (variant === 2) {
        // long lank hair
        g.beginPath();
        g.moveTo(-80, -30);
        g.quadraticCurveTo(-98, 90, -68, 164);
        g.lineTo(-50, 130);
        g.quadraticCurveTo(-68, 40, -62, -30);
        g.fill();
        g.beginPath();
        g.moveTo(80, -30);
        g.quadraticCurveTo(98, 90, 68, 164);
        g.lineTo(50, 130);
        g.quadraticCurveTo(68, 40, 62, -30);
        g.fill();
      }

      // eye sockets
      g.fillStyle = "rgba(20,14,10,0.82)";
      g.beginPath();
      g.ellipse(-31, -12, 21, variant === 1 ? 10 : 13, 0.08, 0, Math.PI * 2);
      g.ellipse(31, -12, 21, variant === 1 ? 10 : 13, -0.08, 0, Math.PI * 2);
      g.fill();
      // eyes
      g.fillStyle = "#1d1712";
      g.beginPath();
      g.arc(-30, -11, 6.5, 0, Math.PI * 2);
      g.arc(30, -11, 6.5, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "rgba(225,215,190,0.75)";
      g.beginPath();
      g.arc(-32, -13, 1.6, 0, Math.PI * 2);
      g.arc(28, -13, 1.6, 0, Math.PI * 2);
      g.fill();

      // brows
      g.strokeStyle = "rgba(20,15,10,0.55)";
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(-52, -34);
      g.quadraticCurveTo(-30, -44, -10, -33);
      g.moveTo(52, -34);
      g.quadraticCurveTo(30, -44, 10, -33);
      g.stroke();

      // nose shadow
      g.strokeStyle = "rgba(50,38,26,0.5)";
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(2, -4);
      g.quadraticCurveTo(-8, 26, 3, 38);
      g.quadraticCurveTo(10, 42, 16, 37);
      g.stroke();

      // mouth
      g.strokeStyle = variant === 0 ? "rgba(45,28,22,0.75)" : "rgba(80,40,38,0.7)";
      g.lineWidth = variant === 1 ? 5 : 4;
      g.beginPath();
      if (variant === 0) {
        g.moveTo(-24, 66);
        g.quadraticCurveTo(0, 60, 24, 67);
      } else if (variant === 1) {
        g.moveTo(-22, 64);
        g.quadraticCurveTo(0, 74, 22, 64);
        g.quadraticCurveTo(0, 68, -22, 64);
        g.fillStyle = "rgba(75,32,32,0.55)";
        g.fill();
      } else {
        g.moveTo(-18, 66);
        g.quadraticCurveTo(0, 61, 18, 66);
      }
      g.stroke();

      // cheek hollows
      g.fillStyle = "rgba(40,28,20,0.16)";
      g.beginPath();
      g.ellipse(-48, 32, 16, 34, 0.25, 0, Math.PI * 2);
      g.ellipse(48, 32, 16, 34, -0.25, 0, Math.PI * 2);
      g.fill();
      g.restore();

      // craquelure
      g.strokeStyle = "rgba(20,15,10,0.2)";
      g.lineWidth = 0.8;
      for (let i = 0; i < 24; i++) {
        let x = rnd() * w;
        let y = rnd() * h;
        g.beginPath();
        g.moveTo(x, y);
        for (let k = 0; k < 4; k++) {
          x += (rnd() - 0.5) * 34;
          y += (rnd() - 0.5) * 34;
          g.lineTo(x, y);
        }
        g.stroke();
      }
      // varnish darkening
      const vg = g.createRadialGradient(w / 2, h / 2, h * 0.2, w / 2, h / 2, h * 0.72);
      vg.addColorStop(0, "rgba(0,0,0,0)");
      vg.addColorStop(1, "rgba(0,0,0,0.62)");
      g.fillStyle = vg;
      g.fillRect(0, 0, w, h);
      speckle(g, w, h, rnd, 0.08, 2200);
    }, { clamp: true });
  }

  /* ---------------------------------------------------------------------- */
  /* Clock face, sigil, glass, glow                                         */
  /* ---------------------------------------------------------------------- */

  function clockFaceTex() {
    return makeTex(512, 512, function (g, w, h) {
      const cx = w / 2;
      const cy = h / 2;
      g.fillStyle = "#15110d";
      g.fillRect(0, 0, w, h);
      const bg = g.createRadialGradient(cx, cy, 20, cx, cy, 240);
      bg.addColorStop(0, "#2a2116");
      bg.addColorStop(1, "#0f0c09");
      g.fillStyle = bg;
      g.beginPath();
      g.arc(cx, cy, 240, 0, Math.PI * 2);
      g.fill();

      g.strokeStyle = "#8d774d";
      g.lineWidth = 8;
      g.beginPath();
      g.arc(cx, cy, 234, 0, Math.PI * 2);
      g.stroke();
      g.strokeStyle = "#4e3f29";
      g.lineWidth = 3;
      g.beginPath();
      g.arc(cx, cy, 208, 0, Math.PI * 2);
      g.stroke();

      // minute ticks
      for (let i = 0; i < 60; i++) {
        const a = (i / 60) * Math.PI * 2;
        const inner = i % 5 === 0 ? 188 : 198;
        g.strokeStyle = i % 5 === 0 ? "#c6b48a" : "#867657";
        g.lineWidth = i % 5 === 0 ? 5 : 2;
        g.beginPath();
        g.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
        g.lineTo(cx + Math.cos(a) * 214, cy + Math.sin(a) * 214);
        g.stroke();
      }

      const numerals = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
      g.fillStyle = "#c8b68d";
      g.font = "bold 38px Georgia, 'Times New Roman', serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
        g.fillText(numerals[i], cx + Math.cos(a) * 154, cy + Math.sin(a) * 154 + 2);
      }
      g.fillStyle = "rgba(185,166,125,0.7)";
      g.font = "italic 20px Georgia, serif";
      g.fillText("Bellweather", cx, cy + 82);
      g.fillStyle = "#0b0907";
      g.beginPath();
      g.arc(cx, cy, 13, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "#8d774d";
      g.lineWidth = 3;
      g.stroke();
      speckle(g, w, h, rng(99), 0.12, 3000);
    }, { clamp: true });
  }

  function sigilTex() {
    const rnd = rng(666);
    return makeTex(512, 512, function (g, w, h) {
      g.clearRect(0, 0, w, h);
      const cx = 256;
      const cy = 256;
      g.strokeStyle = "rgba(196,184,152,0.62)";
      g.fillStyle = "rgba(196,184,152,0.5)";
      g.lineWidth = 5;
      g.beginPath();
      g.arc(cx, cy, 210, 0, Math.PI * 2);
      g.stroke();
      g.lineWidth = 2;
      g.beginPath();
      g.arc(cx, cy, 188, 0, Math.PI * 2);
      g.stroke();
      // star / pentagram-like lines
      g.lineWidth = 4;
      g.beginPath();
      for (let i = 0; i <= 5; i++) {
        const a = ((i * 2) % 5) * ((Math.PI * 2) / 5) - Math.PI / 2;
        const x = cx + Math.cos(a) * 184;
        const y = cy + Math.sin(a) * 184;
        if (i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();
      // inner rings
      g.lineWidth = 3;
      g.beginPath();
      g.arc(cx, cy, 92, 0, Math.PI * 2);
      g.stroke();
      // runes between rings
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const r = 223;
        g.save();
        g.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        g.rotate(a + Math.PI / 2);
        g.lineWidth = 3;
        g.beginPath();
        const s = 9;
        const kind = i % 6;
        if (kind === 0) {
          g.moveTo(-s, -s); g.lineTo(s, s); g.moveTo(s, -s); g.lineTo(-s, s);
        } else if (kind === 1) {
          g.moveTo(0, -s); g.lineTo(0, s); g.moveTo(-s, -s * 0.4); g.lineTo(0, -s); g.lineTo(s, -s * 0.4);
        } else if (kind === 2) {
          g.moveTo(-s, s); g.lineTo(-s, -s); g.lineTo(s, 0); g.lineTo(-s, s);
        } else if (kind === 3) {
          g.moveTo(-s, -s); g.lineTo(s, s); g.moveTo(-s, s); g.lineTo(s, -s); g.moveTo(0, -s); g.lineTo(0, s);
        } else if (kind === 4) {
          g.moveTo(0, -s); g.lineTo(s, s); g.lineTo(-s, s); g.closePath();
        } else {
          g.moveTo(-s, 0); g.lineTo(s, 0); g.moveTo(0, -s); g.lineTo(0, s);
        }
        g.stroke();
        g.restore();
      }
      // handprints / smears
      for (let i = 0; i < 8; i++) {
        const a = rnd() * Math.PI * 2;
        const r = 60 + rnd() * 130;
        g.fillStyle = "rgba(70,18,14,0.24)";
        g.beginPath();
        g.ellipse(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 10 + rnd() * 14, 16 + rnd() * 16, rnd() * 3, 0, Math.PI * 2);
        g.fill();
      }
      // scratches
      for (let i = 0; i < 40; i++) {
        g.strokeStyle = "rgba(210,198,165," + (0.06 + rnd() * 0.1).toFixed(3) + ")";
        g.lineWidth = 1;
        const x = cx + (rnd() - 0.5) * 420;
        const y = cy + (rnd() - 0.5) * 420;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + (rnd() - 0.5) * 50, y + (rnd() - 0.5) * 50);
        g.stroke();
      }
    }, { clamp: true });
  }

  function rainGlassTex() {
    const rnd = rng(321);
    return makeTex(256, 512, function (g, w, h) {
      g.clearRect(0, 0, w, h);
      for (let i = 0; i < 85; i++) {
        const x = rnd() * w;
        const y = rnd() * h;
        const len = 18 + rnd() * 70;
        const grad = g.createLinearGradient(0, y, 0, y + len);
        grad.addColorStop(0, "rgba(200,222,235,0)");
        grad.addColorStop(0.6, "rgba(200,222,235," + (0.1 + rnd() * 0.3).toFixed(3) + ")");
        grad.addColorStop(1, "rgba(200,222,235,0)");
        g.strokeStyle = grad;
        g.lineWidth = 1 + rnd() * 1.4;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + (rnd() - 0.5) * 6, y + len);
        g.stroke();
      }
      for (let i = 0; i < 110; i++) {
        g.fillStyle = "rgba(205,225,238," + (0.08 + rnd() * 0.28).toFixed(3) + ")";
        g.beginPath();
        g.arc(rnd() * w, rnd() * h, 0.8 + rnd() * 2.2, 0, Math.PI * 2);
        g.fill();
      }
    });
  }

  function glowTex() {
    return makeTex(128, 128, function (g, w, h) {
      const grad = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      grad.addColorStop(0, "rgba(255,255,255,1)");
      grad.addColorStop(0.25, "rgba(255,255,255,0.55)");
      grad.addColorStop(0.6, "rgba(255,255,255,0.12)");
      grad.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
    }, { clamp: true });
  }

  function dustTex() {
    return makeTex(64, 64, function (g, w, h) {
      const grad = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      grad.addColorStop(0, "rgba(255,250,235,0.9)");
      grad.addColorStop(0.4, "rgba(255,250,235,0.35)");
      grad.addColorStop(1, "rgba(255,250,235,0)");
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
    }, { clamp: true });
  }

  /* ---------------------------------------------------------------------- */
  /* Material library                                                       */
  /* ---------------------------------------------------------------------- */

  function create() {
    const tex = {
      wallpaper: wallpaperTex(11),
      woodFloor: woodFloorTex(23),
      woodPlain: woodPlainTex(31),
      tileKitchen: tileTex("#77715f", "#4a473d", "#26241f", 41),
      tileBath: tileTex("#918c7c", "#615e53", "#2b2a25", 43),
      plaster: plasterTex(51),
      concrete: concreteTex(61),
      stone: stoneTex(71),
      rugRed: rugTex(81),
      rugHall: rugTex(83, { field: "#2f2d35", border: "#6b5837", accent: "#9b8559", dark: "#161418" }),
      rugBedroom: rugTex(87, { field: "#4a3b2a", border: "#6b5535", accent: "#b29a6b", dark: "#231a12" }),
      cloth: clothTex(91),
      portraitA: portraitTex(101, 0),
      portraitB: portraitTex(103, 1),
      portraitC: portraitTex(107, 2),
      clockFace: clockFaceTex(),
      sigil: sigilTex(),
      rainGlass: rainGlassTex(),
      paper: paperTex(111, true),
      paperBlank: paperTex(113, false),
      mirror: mirrorTex(121),
      glow: glowTex(),
      dust: dustTex()
    };

    const std = function (opts) {
      return new T.MeshStandardMaterial(opts);
    };

    const mat = {
      wallpaperBase: std({ map: tex.wallpaper, roughness: 0.94, metalness: 0.0 }),
      woodFloorBase: std({ map: tex.woodFloor, roughness: 0.82, metalness: 0.0 }),
      tileKitchenBase: std({ map: tex.tileKitchen, roughness: 0.6, metalness: 0.02 }),
      tileBathBase: std({ map: tex.tileBath, roughness: 0.55, metalness: 0.02 }),
      plasterBase: std({ map: tex.plaster, roughness: 0.95 }),
      concreteBase: std({ map: tex.concrete, roughness: 0.9 }),
      stoneBase: std({ map: tex.stone, roughness: 0.94 }),
      woodDark: std({ map: tex.woodPlain, color: 0x9a8672, roughness: 0.74, metalness: 0.02 }),
      woodMid: std({ map: tex.woodPlain, color: 0xd0b08c, roughness: 0.76, metalness: 0.02 }),
      woodLight: std({ map: tex.woodPlain, color: 0xe6cba6, roughness: 0.8 }),
      trim: std({ map: tex.woodPlain, color: 0x86725e, roughness: 0.72 }),
      metal: std({ color: 0x24262a, roughness: 0.42, metalness: 0.78 }),
      metalDark: std({ color: 0x101114, roughness: 0.5, metalness: 0.7 }),
      metalRust: std({ color: 0x4c3527, roughness: 0.8, metalness: 0.45 }),
      brass: std({ color: 0xb08c50, roughness: 0.32, metalness: 0.85 }),
      brassDark: std({ color: 0x755b34, roughness: 0.45, metalness: 0.8 }),
      gold: std({ color: 0x9c7b3e, roughness: 0.38, metalness: 0.8 }),
      fabricGreen: std({ map: tex.cloth, color: 0x3d4a3c, roughness: 0.96 }),
      fabricOchre: std({ map: tex.cloth, color: 0x6d583d, roughness: 0.96 }),
      fabricCream: std({ map: tex.cloth, color: 0xb6ad98, roughness: 0.95 }),
      fabricRed: std({ map: tex.cloth, color: 0x4b2322, roughness: 0.95, side: T.DoubleSide }),
      fabricDark: std({ map: tex.cloth, color: 0x1d1d21, roughness: 0.95, side: T.DoubleSide }),
      fabricBlue: std({ map: tex.cloth, color: 0x2a3440, roughness: 0.95 }),
      curtain: std({ map: tex.cloth, color: 0x3a2c25, roughness: 0.97, side: T.DoubleSide }),
      paper: std({ map: tex.paper, roughness: 0.9, side: T.DoubleSide }),
      paperBlank: std({ map: tex.paperBlank, roughness: 0.9, side: T.DoubleSide }),
      porcelain: std({ color: 0xc5c1b3, roughness: 0.28, metalness: 0.05 }),
      ceramic: std({ color: 0x8c8877, roughness: 0.38, metalness: 0.03 }),
      stoneDark: std({ color: 0x3f3e38, roughness: 0.92 }),
      marble: std({ color: 0x77746a, roughness: 0.36, metalness: 0.05 }),
      wax: std({ color: 0xcfc4a4, roughness: 0.62 }),
      bone: std({ color: 0xb9b09a, roughness: 0.72 }),
      black: std({ color: 0x060606, roughness: 0.95 }),
      soot: std({ color: 0x121110, roughness: 1 }),
      water: std({ color: 0x131d1e, roughness: 0.13, metalness: 0.55, transparent: true, opacity: 0.82 }),
      glass: std({ color: 0x0b141b, roughness: 0.12, metalness: 0.4, emissive: 0x071018, emissiveIntensity: 0.55 }),
      mirror: std({ map: tex.mirror, color: 0xa8a8a0, roughness: 0.16, metalness: 0.75 }),
      flame: new T.MeshBasicMaterial({ color: 0xffb15a, transparent: true, opacity: 0.95 }),
      flameCore: new T.MeshBasicMaterial({ color: 0xffe6b0 }),
      ember: new T.MeshBasicMaterial({ color: 0xff5a1f }),
      bulbOn: std({ color: 0xffe3b0, emissive: 0xffb45e, emissiveIntensity: 1.8, roughness: 0.4 }),
      bulbOff: std({ color: 0x3a3a38, roughness: 0.5, transparent: true, opacity: 0.85 }),
      redBulb: std({ color: 0x5c1612, emissive: 0xb52a1c, emissiveIntensity: 1.2, roughness: 0.4 }),
      dust: new T.PointsMaterial({
        map: tex.dust,
        color: 0xd8d2c2,
        size: 0.032,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        blending: T.AdditiveBlending,
        sizeAttenuation: true
      })
    };

    // Wallpaper / floor / portrait variants are cloned by the world builder.
    mat.portraitA = std({ map: tex.portraitA, roughness: 0.72 });
    mat.portraitB = std({ map: tex.portraitB, roughness: 0.72 });
    mat.portraitC = std({ map: tex.portraitC, roughness: 0.72 });
    mat.rugRed = std({ map: tex.rugRed, roughness: 0.98 });
    mat.rugHall = std({ map: tex.rugHall, roughness: 0.98 });
    mat.rugBedroom = std({ map: tex.rugBedroom, roughness: 0.98 });
    mat.sign = std({ color: 0x3a2c1d, roughness: 0.8 });
    mat.glassDark = std({ color: 0x05090d, roughness: 0.2, metalness: 0.3 });

    return { tex: tex, mat: mat };
  }

  window.GameTextures = { create: create };
})();
