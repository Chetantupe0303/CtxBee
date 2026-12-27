// Artwork coordinates are in an 835 x 660 field, with the thorax at (0, 0).
// Bake the small engraved details once, then articulate the layers in bee.ts.
const { sin, cos, PI, sqrt, abs, pow, max } = Math;
type Brush = CanvasRenderingContext2D;
const tau = PI * 2;
export function random(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}
export function dot(g: Brush, x: number, y: number, r: number, ink: string) {
  g.fillStyle = ink;
  g.beginPath();
  g.arc(x, y, r, 0, tau);
  g.fill();
}
function stroke(
  g: Brush,
  path: string,
  ink: string | CanvasGradient,
  width = 1,
) {
  g.strokeStyle = ink;
  g.lineWidth = width;
  g.stroke(new Path2D(path));
}
export function star(g: Brush, x: number, y: number, r: number, ink: string) {
  g.save();
  g.translate(x, y);
  g.scale(r, r);
  g.fillStyle = ink;
  g.fill(
    new Path2D(
      "M0 -1Q.05 -.04 .82 0Q.05 .04 0 1Q-.05 .04 -.82 0Q-.05 -.04 0 -1",
    ),
  );
  g.restore();
}
function lightAt(g: Brush, x: number, y: number, r: number, ...inks: string[]) {
  const gradient = g.createRadialGradient(x, y, 0, x, y, r);
  inks.forEach((c, i) => gradient.addColorStop(i / (inks.length - 1), c));
  return gradient;
}
export function glow(g: Brush, x: number, y: number, r: number, color: string) {
  g.fillStyle = lightAt(g, x, y, r, color, color.slice(0, 7) + "00");
  g.fillRect(x - r, y - r, 2 * r, 2 * r);
}
export function artwork(light: boolean, density: number) {
  const rand = random(734);
  const gold = light ? "#ad5805" : "#ffb024",
    wire = light ? "#70380b" : "#ffd570",
    hot = light ? "#c77a05" : "#fff3b2";
  function layer(
    x: number,
    y: number,
    w: number,
    h: number,
    paint: (g: Brush) => void,
  ) {
    const c = document.createElement("canvas");
    c.width = Math.ceil(w * density);
    c.height = Math.ceil(h * density);
    const g = c.getContext("2d")!;
    g.scale(density, density);
    g.translate(-x, -y);
    g.lineCap = g.lineJoin = "round";
    paint(g);
    return (target: Brush) => target.drawImage(c, x, y, w, h);
  }
  const sky = layer(-400, -330, 800, 660, (g) => {
    // A navigation dial with major and minor divisions, set behind the wings.
    for (const [radius, dash, opacity] of [
      [209, 3, 0.35],
      [244, 0, 0.27],
      [276, 1, 0.34],
      [282, 0, 0.14],
    ]) {
      g.setLineDash(dash ? [dash, 5] : []);
      g.globalAlpha = opacity;
      g.beginPath();
      g.arc(0, 0, radius, 0, tau);
      g.strokeStyle = gold;
      g.lineWidth = 0.8;
      g.stroke();
    }
    g.setLineDash([]);
    for (let i = 0; i < 180; i++) {
      const a = (i * PI) / 90,
        major = i % 15 === 0;
      const r = major ? 256 : i % 5 === 0 ? 251 : 247;
      g.globalAlpha = major ? 0.78 : 0.36;
      stroke(
        g,
        "M" +
          245 * cos(a) +
          " " +
          245 * sin(a) +
          "L" +
          r * cos(a) +
          " " +
          r * sin(a),
        wire,
        major ? 1.6 : 0.9,
      );
    }
    for (const [x, y] of [
      [0, 282],
      [0, -282],
      [-282, 0],
      [282, 0],
      [-316, 204],
      [316, -204],
      [285, 233],
      [-285, -233],
    ]) {
      g.globalAlpha = 0.7;
      stroke(
        g,
        "M" + (x - 5) + " " + y + "h10M" + x + " " + (y - 5) + "v10",
        wire,
        0.9,
      );
    }
    for (let i = 0; i < 1750; i++) {
      const a = rand() * tau,
        r = 150 + rand() * 245,
        x = r * cos(a),
        y = r * sin(a) * 0.85;
      g.globalAlpha = rand() * 0.8 * max(0, 1 - (r - 240) / 143);
      dot(g, x, y, 0.32 + pow(rand(), 5) * 1.3, rand() < 0.6 ? gold : hot);
    }
    for (const [angle, w, h] of [
      [-0.53, 375, 119],
      [0.34, 337, 167],
    ]) {
      g.save();
      g.rotate(angle);
      g.globalAlpha = 0.33;
      g.strokeStyle = gold;
      g.lineWidth = 0.85;
      g.beginPath();
      g.ellipse(0, 0, w, h, 0, 0, tau);
      g.stroke();
      for (let i = 0; i < 800; i++) {
        const a = rand() * tau,
          delta = (rand() - 0.5) * pow(rand(), 3) * 60;
        const x = cos(a) * (w + delta),
          y = sin(a) * (h + delta);
        g.globalAlpha = rand() * 0.7;
        dot(g, x, y, 0.28 + rand() * 0.78, rand() < 0.62 ? gold : hot);
      }
      g.restore();
    }
    g.globalAlpha = 1;
    for (const [x, y] of [
      [172, 172],
      [-172, -172],
      [120, -213],
      [-216, 114],
    ]) {
      dot(g, x, y, 6, light ? "#fffaf2" : "#160f06");
      dot(g, x, y, 3, gold);
      glow(g, x, y, 18, "#ffad3655");
    }
  });
  function wing(rear: boolean) {
    return layer(0, -255, 375, 436, (g) => {
      // The two pairs share a shoulder, with shorter, swept back hindwings.
      if (rear) {
        g.translate(19, 14);
        g.rotate(0.61);
        g.scale(0.7, 0.77);
      }
      const outline =
        "M37 -20C93 -112 217 -196 310 -190Q349 -186 329 -145C290 -75 176 -36 94 -23Q62 -16 37 -20Z";
      const path = new Path2D(outline);
      const membrane = g.createLinearGradient(100, -46, 215, -210);
      const colors = light
        ? ["#e88b22aa", "#ffecbeaa", "#bc752b66", "#fffaf1cc", "#b7580099"]
        : ["#f58f0966", "#ffe8a918", "#ffce6c40", "#fff9d51a", "#ffc45785"];
      colors.forEach((ink, i) => membrane.addColorStop(i / 4, ink));
      g.fillStyle = membrane;
      g.fill(path);
      g.save();
      g.clip(path);
      for (let i = 0; i < 140; i++) {
        g.globalAlpha = 0.04 + rand() * 0.13;
        const x = rand() * 340;
        stroke(g, "M" + x + " -212q15 85 -115 190", wire, rand() * 1.3);
      }
      // Hexagonal facets and scattered points catch the light between veins.
      for (let i = 0; i < 34; i++)
        for (let j = 0; j < 25; j++) {
          const x = i * 10.5,
            y = -203 + 12.12 * j + (i % 2) * 6.06;
          g.globalAlpha = rand() * 0.24;
          stroke(
            g,
            "M" + (x - 7) + " " + y + "l3.5 -6.06h7l3.5 6.06",
            hot,
            0.8,
          );
        }
      for (let i = 0; i < 12500; i++) {
        const x = 40 + rand() * 300,
          y = rand() * 180 - 195;
        g.globalAlpha =
          (0.12 + rand() * 0.8) * (0.72 + 0.26 * sin(0.033 * x - 0.052 * y));
        dot(g, x, y, rand() * 0.96 + 0.2, rand() < 0.44 ? gold : hot);
      }
      g.restore();
      const ribs = [
        "M40 -23Q132 -144 256 -169Q302 -182 332 -176",
        "M43 -22Q91 -78 158 -96Q236 -119 256 -169",
        "M64 -22Q112 -49 158 -96L154 -133",
        "M88 -23L175 -64Q217 -80 237 -77",
        "M175 -64L181 -103",
        "M234 -137Q244 -113 302 -111",
        "M204 -78L244 -124Q260 -143 278 -176",
        "M262 -121L329 -153M276 -125L273 -93",
        "M108 -75L114 -100M251 -151L212 -165",
      ];
      function trace(d: string, w: number) {
        g.globalAlpha = light ? 0.58 : 0.88;
        stroke(g, d, gold, w * 2.25);
        g.globalAlpha = 0.95;
        stroke(g, d, hot, w);
        const pathMeasure = document.createElementNS(
          "http://www.w3.org/2000/svg",
          "path",
        );
        pathMeasure.setAttribute("d", d);
        const length = pathMeasure.getTotalLength();
        for (let t = 0; t < length; t += 1.8) {
          const p = pathMeasure.getPointAtLength(t);
          g.globalAlpha = rand() * 0.9;
          dot(
            g,
            p.x + (rand() - 0.5) * 6,
            p.y + (rand() - 0.5) * 6,
            0.4 + rand() * 0.9,
            wire,
          );
        }
      }
      ribs.forEach((r, i) => trace(r, i < 3 ? 1.25 : 0.82));
      trace(outline, 1.7);
      g.globalAlpha = 1;
      for (const [x, y] of [
        [158, -96],
        [256, -169],
        [175, -64],
        [244, -124],
        [302, -111],
        [331, -150],
        [212, -165],
      ]) {
        glow(g, x, y, 13, "#ffbe3955");
        dot(g, x, y, 1.8, hot);
        star(g, x, y, 7, hot);
      }
    });
  }
  const legs = layer(-235, -208, 470, 455, (g) => {
    for (const side of [-1, 1]) {
      g.save();
      g.scale(side, 1);
      const joints = [
        [
          [26, -45],
          [86, -84],
          [94, -146],
          [123, -180],
          [139, -186],
        ],
        [
          [41, -24],
          [125, 14],
          [158, 76],
          [198, 100],
          [205, 115],
        ],
        [
          [28, 23],
          [116, 89],
          [125, 163],
          [164, 199],
          [171, 219],
        ],
      ];
      for (const [k, leg] of joints.entries()) {
        for (let j = 1; j < leg.length; j++) {
          const [x, y] = leg[j - 1],
            [a, b] = leg[j],
            w = (k === 2 ? 14 : 9) * (1 - j * 0.18);
          const d = "M" + x + " " + y + "L" + a + " " + b;
          stroke(g, d, gold, w + 2);
          stroke(g, d, "#211709", w);
          g.save();
          g.translate(-w * 0.26, 0);
          stroke(g, d, hot, w * 0.21);
          g.restore();
          dot(g, a, b, w * 0.69, wire);
          dot(g, a, b, w * 0.46, "#211709");
          for (let i = 0; i < 65; i++) {
            const t = rand();
            dot(
              g,
              x + (a - x) * t + (rand() - 0.5) * w * 1.3,
              y + (b - y) * t,
              0.75,
              rand() > 0.4 ? gold : wire,
            );
          }
        }
      }
      g.restore();
    }
  });
  const body = layer(-146, -274, 292, 558, (g) => {
    // Dense flecks and contour hatching model the curved abdomen in bands.
    stroke(g, "M0 202L0 256", wire, 2);
    g.fillStyle = gold;
    g.fill(new Path2D("M-9 211L0 256 9 211Z"));
    const brightGold = [
      "#8e4504",
      "#cf6900",
      "#f79a03",
      "#ffbf18",
      "#ffda62",
      "#fff0ac",
    ];
    const dark = [
      "#090909",
      "#0c0b0a",
      "#16120c",
      "#20180f",
      "#382714",
      "#6a451c",
    ];
    for (let y = 21; y < 232; y += 0.8) {
      const v = (y - 111) / 121,
        rx = 65 * sqrt(1 - v * v) * (1 - 0.3 * v);
      for (let x = -rx; x <= rx; x += 0.85) {
        const u = x / rx,
          z = sqrt(max(0, 1 - u * u)),
          line = y + z * 18 + u * 6;
        const band = line % 52,
          amber = band < 30 || y > 214;
        const bright =
          z * 0.85 -
          0.4 * u +
          0.55 * pow(abs(u), 9) -
          band * 0.008 +
          rand() * 0.48;
        g.fillStyle = (amber ? brightGold : dark)[
          Math.min(5, Math.max(0, Math.floor(bright * 4)))
        ];
        if (abs(u) > 0.97 || band < 1.6) g.fillStyle = "#ffc34a";
        g.fillRect(x, y, 1.32, 1.32);
        if (rand() < 0.045)
          dot(
            g,
            x,
            y,
            0.42 + rand() * 0.79,
            rand() < 0.75 ? "#f49518" : "#fff8ab",
          );
      }
    }
    for (const s of [-1, 1]) {
      g.save();
      g.scale(s, 1);
      const d = "M16 -124Q30 -198 78 -221L97 -234";
      stroke(g, d, gold, 4);
      stroke(g, d, hot, 1.1);
      glow(g, 97, -234, 21, "#ffac00aa");
      dot(g, 97, -234, 5.5, gold);
      dot(g, 97, -234, 3.1, hot);
      g.restore();
    }
    function oval(
      x: number,
      y: number,
      w: number,
      h: number,
      angle: number,
      fill: CanvasGradient,
    ) {
      g.beginPath();
      g.ellipse(x, y, w, h, angle, 0, tau);
      g.fillStyle = fill;
      g.fill();
      g.strokeStyle = gold;
      g.lineWidth = 2;
      g.stroke();
    }
    oval(
      0,
      -109,
      54,
      53,
      0,
      lightAt(g, -17, -131, 72, "#634215", "#120f0b", "#090807"),
    );
    for (let i = 0; i < 4200; i++) {
      const a = rand() * tau,
        r = rand() * 52;
      const x = r * cos(a),
        y = r * sin(a);
      dot(
        g,
        x,
        y - 109,
        rand() + 0.24,
        abs(x) < 12 || r > 45
          ? rand() < 0.65
            ? "#fcb221"
            : "#fff2aa"
          : "#614119",
      );
    }
    for (const s of [-1, 1]) {
      g.save();
      g.scale(s, 1);
      g.translate(42, -119);
      g.rotate(-0.27);
      oval(
        0,
        0,
        17,
        29,
        0,
        lightAt(g, -6, -13, 28, "#bfa977", "#302819", "#050508"),
      );
      for (let i = -3; i <= 3; i++)
        for (let j = -6; j <= 6; j++) {
          if ((i / 4) ** 2 + (j / 7) ** 2 < 1)
            dot(g, i * 4, j * 4 + (i % 2) * 2, 1.35, "#ffbb374d");
        }
      dot(g, -5, -14, 3.7, "#fffad3");
      dot(g, -2, -9, 1.5, "#fffad3");
      g.restore();
    }
    oval(
      0,
      -19,
      71,
      77,
      0,
      lightAt(g, -13, -32, 89, "#362106", "#ffb51a", "#6c3706"),
    );
    for (let i = 0; i < 15000; i++) {
      const a = rand() * tau,
        r = 31 + rand() * 44;
      const x = cos(a) * r,
        y = sin(a) * r * 1.06 - 19;
      const f = rand() + 0.27 * sin(a * 3) - 0.25 * cos(a) - 0.16 * sin(a);
      const color =
        f < 0.12
          ? "#5d2b04"
          : f < 0.43
            ? "#d76c01"
            : f < 0.74
              ? "#ffb400"
              : f < 1.1
                ? "#ffda52"
                : "#fff7be";
      const l = pow(rand(), 3) * 9 + 0.5;
      g.strokeStyle = color;
      g.lineWidth = 0.45 + rand() * 0.88;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + cos(a + 0.35) * l, y + sin(a + 0.35) * l);
      g.stroke();
    }
    // A recessed, six-sided prompt key in the thorax.
    const port = new Path2D("M0 -62L37 -41V2L0 24 -37 2V-41Z");
    g.fillStyle = "#171209";
    g.fill(port);
    g.lineWidth = 2.4;
    g.strokeStyle = "#ffed91";
    g.stroke(port);
    glow(g, 0, -19, 36, "#ffb0004a");
    stroke(g, "M-18 -30l12 11-12 11M1 -8h15", "#ffd352", 5);
  });
  return { sky, body, legs, fore: wing(false), hind: wing(true) };
}
