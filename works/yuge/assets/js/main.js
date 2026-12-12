/* main.js — 土鍋ごはん ゆげ（架空店）
   外部ライブラリなし。1本のrAFループで全演出を回す。
   1.共通  2.ローダー  3.呼吸する枠  4.波  5.湯気(吹ける)  6.炊飯20分
   7.文字点灯  8.献立デッキ  9.リビール/ヘッダー/ナビ/フォーム/カーソル/停止 */

(function () {
  "use strict";

  var root = document.documentElement;
  var STATIC = root.classList.contains("is-static");
  var isFine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var vh = window.innerHeight;
  var time = 0;
  var scrollVel = 0;      // なめらかにしたスクロール速度(px/frame)
  var lastY = window.scrollY;
  var tickers = [];

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function progressOf(el) {
    var r = el.getBoundingClientRect();
    var range = r.height - vh;
    return range > 0 ? clamp(-r.top / range, 0, 1) : 0;
  }
  function inView(el, margin) {
    var r = el.getBoundingClientRect();
    margin = margin || 0;
    return r.bottom > -margin && r.top < vh + margin;
  }
  function splitChars(el, cls) {
    var text = el.textContent;
    el.textContent = "";
    var spans = [];
    text.split("").forEach(function (c, i) {
      var s = document.createElement("span");
      s.className = cls;
      s.textContent = c;
      s.style.setProperty("--i", i);
      el.appendChild(s);
      spans.push(s);
    });
    return spans;
  }

  window.addEventListener("resize", function () { vh = window.innerHeight; });

  /* ---------- 2. ローダー ---------- */
  function initLoader() {
    var loader = document.querySelector(".loader");
    document.querySelectorAll(".hero__line").forEach(function (line) {
      var base = line === document.querySelector(".hero__line") ? 0 : 10;
      splitChars(line, "ch").forEach(function (s, i) { s.style.setProperty("--i", base + i); });
    });
    if (STATIC) { document.body.classList.add("is-open"); return; }
    document.body.classList.add("is-loading");
    var started = performance.now();
    var done = false;
    function finish() {
      if (done) return;
      done = true;
      var wait = Math.max(0, 1700 - (performance.now() - started));
      setTimeout(function () {
        loader.classList.add("is-done");
        document.body.classList.remove("is-loading");
        document.body.classList.add("is-open");
      }, wait);
    }
    var fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
    Promise.all([fontsReady, new Promise(function (r) {
      if (document.readyState === "complete") r(); else window.addEventListener("load", r);
    })]).then(finish);
    setTimeout(finish, 5000); // 保険: 何かが詰まっても5秒で開ける
  }

  /* ---------- 3. 呼吸する切り抜き枠(縁は和紙のようにギザギザ、周りに大小の粒)
     写真をSVGの<image>に移し、マスク(形＋粒)にノイズで揺らぎを足して切り抜く */
  var NS = "http://www.w3.org/2000/svg";
  var NOISE = "assets/img/noise.png"; // 作り置きのノイズ(R,Gに別々の模様)。feTurbulenceの代わり
  function svgEl(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function blobRadii(t, seed, amp, base) {
    var r = [];
    for (var i = 0; i < 8; i++) r.push(base + amp * (0.6 * Math.sin(t * 0.55 + seed + i * 1.9) + 0.4 * Math.sin(t * 0.31 + seed * 2.3 + i * 3.1)));
    return r;
  }
  function radiusAt(radii, a) {
    var N = radii.length, f = ((a + Math.PI / 2) / (Math.PI * 2) * N % N + N) % N;
    var i = Math.floor(f), k = f - i, s = k * k * (3 - 2 * k);
    return radii[i] * (1 - s) + radii[(i + 1) % N] * s;
  }
  function blobD(radii, w, h) {
    var N = radii.length, pts = [], i;
    for (i = 0; i < N; i++) {
      var a = (i / N) * Math.PI * 2 - Math.PI / 2;
      pts.push([(0.5 + Math.cos(a) * radii[i]) * w, (0.5 + Math.sin(a) * radii[i]) * h]);
    }
    var d = "M" + pts[0][0].toFixed(1) + " " + pts[0][1].toFixed(1);
    for (i = 0; i < N; i++) {
      var p0 = pts[(i - 1 + N) % N], p1 = pts[i], p2 = pts[(i + 1) % N], p3 = pts[(i + 2) % N];
      d += "C" + (p1[0] + (p2[0] - p0[0]) / 6).toFixed(1) + " " + (p1[1] + (p2[1] - p0[1]) / 6).toFixed(1) + " " +
        (p2[0] - (p3[0] - p1[0]) / 6).toFixed(1) + " " + (p2[1] - (p3[1] - p1[1]) / 6).toFixed(1) + " " + p2[0].toFixed(1) + " " + p2[1].toFixed(1);
    }
    return d + "Z";
  }
  function initBlobs() {
    var items = [];
    document.querySelectorAll("[data-blob]").forEach(function (fig, n) {
      var img = fig.querySelector("img");
      var rnd = (function (seed) { return function () { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }; })(n * 977 + 13);
      var svg = svgEl("svg", { class: "blob-svg", role: "img", "aria-label": img.alt, preserveAspectRatio: "none" });
      var defs = svgEl("defs", {}, svg);
      var fid = "rough-" + n, mid = "bmask-" + n;
      var filt = svgEl("filter", { id: fid, x: "-25%", y: "-25%", width: "150%", height: "150%" }, defs);
      svgEl("feImage", { href: NOISE, preserveAspectRatio: "none", x: "0", y: "0", width: "150", height: "150", result: "n0" }, filt);
      svgEl("feTile", { in: "n0", result: "n" }, filt);
      var disp = svgEl("feDisplacementMap", { in: "SourceGraphic", in2: "n", scale: "20", xChannelSelector: "R", yChannelSelector: "G" }, filt);
      var mask = svgEl("mask", { id: mid, maskUnits: "userSpaceOnUse" }, defs);
      var g = svgEl("g", { filter: "url(#" + fid + ")", fill: "#fff" }, mask);
      var path = svgEl("path", {}, g);
      // 粒: 大きいもの・中くらい・小さいものを混ぜる
      var dots = [];
      for (var k = 0; k < 16; k++) {
        var size = k < 3 ? 0.05 + rnd() * 0.025 : k < 8 ? 0.022 + rnd() * 0.014 : 0.007 + rnd() * 0.009;
        dots.push({
          el: svgEl("circle", {}, g), a: rnd() * Math.PI * 2, off: 0.03 + rnd() * 0.07,
          r: size, sp: (rnd() - 0.5) * 0.12, ph: rnd() * 6
        });
      }
      var image = svgEl("image", { href: img.currentSrc || img.src, preserveAspectRatio: fig.classList.contains("hero__photo") ? "xMidYMid slice" : "xMidYMid slice", mask: "url(#" + mid + ")" }, svg);
      fig.replaceChild(svg, img);
      items.push({ fig: fig, svg: svg, mask: mask, image: image, path: path, dots: dots, disp: disp, pull: [0, 0, 0, 0, 0, 0, 0, 0], pv: [0, 0, 0, 0, 0, 0, 0, 0], seed: n * 2.7 + 0.4, base: fig.classList.contains("hero__photo") ? 0.425 : 0.41, w: 0, h: 0 });
    });
    function size(b) {
      var w = b.fig.clientWidth, h = b.fig.clientHeight;
      if (!w || !h) return false;
      if (w !== b.w || h !== b.h) {
        b.w = w; b.h = h;
        b.svg.setAttribute("viewBox", "0 0 " + w + " " + h);
        // 写真は箱より一回り大きく敷く: 枠や粒が箱からはみ出しても平らに切れない
        var pad = Math.max(w, h) * 0.18;
        [b.mask, b.image].forEach(function (el) {
          el.setAttribute("x", -pad); el.setAttribute("y", -pad);
          el.setAttribute("width", w + pad * 2); el.setAttribute("height", h + pad * 2);
        });
        b.disp.setAttribute("scale", Math.max(8, Math.min(w, h) * 0.022).toFixed(1));
      }
      return true;
    }
    // カーソルを近づけると、枠がお餅のようにそちらへ伸び、離すとぷるんと戻る
    var px = -1e4, py = -1e4;
    window.addEventListener("pointermove", function (e) { px = e.clientX; py = e.clientY; });
    window.addEventListener("pointerleave", function () { px = py = -1e4; });
    function draw(force) {
      items.forEach(function (b) {
        if (!force && !inView(b.fig, 100)) return;
        if (!size(b)) return;
        var amp = 0.038 + Math.min(scrollVel * 0.0004, 0.01);
        var tt = time * (1 + Math.min(scrollVel * 0.005, 0.3));
        var radii = blobRadii(tt, b.seed, amp, b.base);
        var rc = b.fig.getBoundingClientRect();
        var nx = (px - rc.left) / rc.width - 0.5, ny = (py - rc.top) / rc.height - 0.5;
        var dn = Math.hypot(nx, ny), ap = Math.atan2(ny, nx);
        var near = 1 - clamp((dn - 0.3) / 0.45, 0, 1);
        for (var i = 0; i < 8; i++) {
          var ai = (i / 8) * Math.PI * 2 - Math.PI / 2;
          var face = Math.max(0, Math.cos(ai - ap));
          var target = near * Math.pow(face, 3) * 0.075;
          b.pv[i] = (b.pv[i] + (target - b.pull[i]) * 0.09) * 0.8;   // ばね
          b.pull[i] += b.pv[i];
          radii[i] += b.pull[i];
        }
        b.path.setAttribute("d", blobD(radii, b.w, b.h));
        var m = Math.min(b.w, b.h);
        b.dots.forEach(function (d) {
          var a = d.a + tt * d.sp;
          var away = near * Math.max(0, Math.cos(a - ap)) * 0.05;   // 粒はカーソルから少し逃げる
          var rr = radiusAt(radii, a) + d.off + away + Math.sin(tt * 0.8 + d.ph) * 0.012;
          d.el.setAttribute("cx", ((0.5 + Math.cos(a) * rr) * b.w).toFixed(1));
          d.el.setAttribute("cy", ((0.5 + Math.sin(a) * rr) * b.h).toFixed(1));
          d.el.setAttribute("r", (d.r * m * (0.9 + 0.1 * Math.sin(tt + d.ph))).toFixed(1));
        });
      });
    }
    draw(true);
    window.addEventListener("resize", function () { draw(true); });
    var odd = false;
    if (!STATIC) tickers.push(function () { odd = !odd; if (odd) draw(false); });
    else window.addEventListener("load", function () { draw(true); });
  }

  /* ---------- 4. 波の区切り(速くスクロールすると大きく揺れる)
     SVGで描き、縁を和紙のようにちぎって、境目の向こうへ大小の粒を散らす */
  function initWaves() {
    var waves = [];
    document.querySelectorAll("[data-wave]").forEach(function (w, n) {
      var svg = svgEl("svg", { class: "wave__svg", preserveAspectRatio: "none", "aria-hidden": "true" });
      var defs = svgEl("defs", {}, svg);
      var fid = "wave-rough-" + n;
      var f = svgEl("filter", { id: fid, x: "-2%", y: "-40%", width: "104%", height: "180%", "color-interpolation-filters": "sRGB" }, defs);
      svgEl("feImage", { href: NOISE, preserveAspectRatio: "none", x: "0", y: "0", width: "180", height: "180", result: "t0" }, f);
      svgEl("feTile", { in: "t0", result: "t" }, f);
      svgEl("feDisplacementMap", { in: "SourceGraphic", in2: "t", scale: "16", xChannelSelector: "R", yChannelSelector: "G" }, f);
      var fill;
      if (w.getAttribute("data-fill") === "paper2") {
        var pat = svgEl("pattern", { id: "wave-pat-" + n, patternUnits: "userSpaceOnUse", width: "512", height: "512" }, defs);
        svgEl("rect", { width: "512", height: "512", fill: "#EDE2D3" }, pat);
        svgEl("image", { href: "assets/img/washi.webp", width: "512", height: "512" }, pat);
        fill = "url(#wave-pat-" + n + ")";
      } else fill = "#15110E";
      var g = svgEl("g", { filter: "url(#" + fid + ")", fill: fill }, svg);
      var path = svgEl("path", {}, g);
      var dots = [];
      for (var k = 0; k < 22; k++) {
        dots.push({ el: svgEl("circle", {}, g), x: Math.random(), off: 0.12 + Math.random() * 0.75, r: k < 4 ? 7 + Math.random() * 6 : k < 11 ? 3 + Math.random() * 3 : 1 + Math.random() * 1.6, ph: Math.random() * 6 });
      }
      w.appendChild(svg);
      waves.push({ el: w, svg: svg, path: path, dots: dots, flip: w.classList.contains("wave--flip"), seed: n * 1.3, amp: 16 });
    });
    function yAt(w, x, k) {
      var y = 64 + Math.sin(x * 0.004 + time * 0.8 + w.seed) * w.amp + Math.sin(x * 0.011 - time * 1.3 + w.seed * 2) * w.amp * 0.35;
      return (w.flip ? 120 - y : y) * k;
    }
    function draw(force) {
      waves.forEach(function (w) {
        if (!force && !inView(w.el, 50)) return;
        var W = w.el.clientWidth, H = w.el.clientHeight, k = H / 120;
        w.svg.setAttribute("viewBox", "0 0 " + W + " " + H);
        w.amp = lerp(w.amp, 14 + Math.min(scrollVel * 0.35, 10), 0.03);
        var edge = w.flip ? -20 : H + 20;
        var d = "M-20 " + edge;
        for (var x = -40; x <= 1480; x += 40) d += " L" + (x / 1440 * W).toFixed(1) + " " + yAt(w, x, k).toFixed(1);
        w.path.setAttribute("d", d + " L" + (W + 20) + " " + edge + " Z");
        // しぶき: 塗りの外側(相手のセクション側)に、ゆっくり漂う粒
        w.dots.forEach(function (dt) {
          var xx = dt.x * 1440, yy = yAt(w, xx, k);
          var away = (w.flip ? 1 : -1) * dt.off * 34 * k * (0.8 + 0.2 * Math.sin(time * 0.7 + dt.ph));
          dt.el.setAttribute("cx", (dt.x * W + Math.sin(time * 0.4 + dt.ph) * 6).toFixed(1));
          dt.el.setAttribute("cy", (yy + away).toFixed(1));
          dt.el.setAttribute("r", dt.r.toFixed(1));
        });
      });
    }
    draw(true);
    window.addEventListener("resize", function () { draw(true); });
    var odd = false;
    if (!STATIC) tickers.push(function () { odd = !odd; if (odd) draw(false); });
  }

  /* ---------- 5. 吹ける湯気(共通の部品) ----------
     makeSteam(親要素, {css: キャンバスの位置}) → { tick(出どころ[]), burst(四角, 数) }
     出どころ・四角は画面座標(getBoundingClientRect)で渡す。カーソルや指の動きで湯気が流れる */
  var pointer = { x: -9999, y: -9999, vx: 0, vy: 0, on: false };
  window.addEventListener("pointermove", function (e) {
    if (pointer.on) { pointer.vx = lerp(pointer.vx, e.clientX - pointer.x, 0.5); pointer.vy = lerp(pointer.vy, e.clientY - pointer.y, 0.5); }
    pointer.x = e.clientX; pointer.y = e.clientY; pointer.on = true;
  });
  document.addEventListener("pointerleave", function () { pointer.on = false; });
  var puffSprite = (function () {
    var c = document.createElement("canvas"); c.width = c.height = 128;
    var g = c.getContext("2d"), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, "rgba(255,252,246,1)"); gr.addColorStop(0.45, "rgba(255,250,242,.45)"); gr.addColorStop(1, "rgba(255,250,242,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return c;
  })();
  var shadeSprite = (function () {   // 明るい紙の上で白い湯気を見せるための、ごく薄い影
    var c = document.createElement("canvas"); c.width = c.height = 128;
    var g = c.getContext("2d"); g.drawImage(puffSprite, 0, 0);
    g.globalCompositeOperation = "source-in"; g.fillStyle = "rgb(140,104,78)"; g.fillRect(0, 0, 128, 128);
    return c;
  })();
  function makeSteam(host, css, opt) {
    opt = opt || {};
    var cv = document.createElement("canvas");
    cv.className = "steam-layer"; cv.setAttribute("aria-hidden", "true");
    cv.style.cssText = "position:absolute;pointer-events:none;" + css;
    host.appendChild(cv);
    var ctx = cv.getContext("2d"), dpr = Math.min(window.devicePixelRatio || 1, 1.5), W = 0, H = 0, parts = [], acc = 0;
    var MAX = opt.max || 120, ALPHA = opt.alpha || 0.1, SCALE = opt.scale || 1;
    function fit() {
      var w = cv.clientWidth, h = cv.clientHeight;
      if (w !== W || h !== H) { W = w; H = h; cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    }
    function add(x, y, big, a) {
      parts.push({ x: x, y: y, vx: (Math.random() - 0.5) * (big ? 1.1 : 0.3), vy: -(big ? 0.9 : 0.7) - Math.random() * (big ? 1.3 : 0.7),
        life: 0, max: (big ? 90 : 160) + Math.random() * 90, size: (big ? 30 : 16) + Math.random() * 20, seed: Math.random() * 100, a: a });
    }
    return {
      // em: [{x, y, spread, rate(1フレームあたりの数), a(濃さ倍率)}]
      tick: function (ems) {
        fit();
        var r = cv.getBoundingClientRect();
        (ems || []).forEach(function (em) {
          acc += em.rate;
          while (acc >= 1 && parts.length < MAX) {
            acc -= 1;
            add(em.x - r.left + (Math.random() - 0.5) * em.spread * 2, em.y - r.top - Math.random() * 10, false, em.a || 1);
          }
        });
        pointer.vx *= 0.92; pointer.vy *= 0.92;
        var px = pointer.x - r.left, py = pointer.y - r.top;
        ctx.clearRect(0, 0, W, H);
        for (var i = parts.length - 1; i >= 0; i--) {
          var p = parts[i];
          p.life++;
          var t = p.life / p.max;
          if (t >= 1) { parts.splice(i, 1); continue; }
          p.vx += Math.sin(p.y * 0.012 + time * 1.4 + p.seed) * 0.012;
          if (pointer.on) {
            var dx = p.x - px, dy = p.y - py, dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < 200) {
              var f = 1 - dist / 200;
              p.vx += pointer.vx * 0.045 * f + (dx / (dist + 1)) * 0.25 * f;
              p.vy += pointer.vy * 0.045 * f + (dy / (dist + 1)) * 0.15 * f;
            }
          }
          p.vx *= 0.985; p.vy = p.vy * 0.985 - 0.004;
          p.x += p.vx; p.y += p.vy;
          var sz = p.size * (1 + t * 3) * SCALE;
          // rise: 出どころで一番濃く、昇るほど薄く(一本の湯気の柱)。通常: 途中で一番濃い
          var fade = opt.rise ? Math.pow(1 - t, 1.4) * Math.min(1, t * 10) : Math.sin(t * Math.PI);
          if (opt.rise) fade = Math.sqrt(fade);
          if (opt.shade) {
            ctx.globalAlpha = fade * fade * ALPHA * p.a * 0.12;
            ctx.drawImage(shadeSprite, p.x - sz * 0.6, p.y - sz * 0.6, sz * 1.2, sz * 1.2);
          }
          ctx.globalAlpha = fade * fade * ALPHA * p.a;
          ctx.drawImage(puffSprite, p.x - sz / 2, p.y - sz / 2, sz, sz);
        }
        ctx.globalAlpha = 1;
      },
      // 四角(画面座標)の中から一気に湯気を出す
      burst: function (rect, count, upto) {
        var r = cv.getBoundingClientRect();
        for (var c = 0; c < count && parts.length < MAX * 2; c++) {
          add(rect.left - r.left + Math.random() * rect.width, rect.top - r.top + Math.random() * rect.height * (upto || 1), true, 1);
        }
      }
    };
  }
  // 写真(object-fit: cover)の中の一点を、画面座標に直す
  function coverPoint(box, iw, ih, fx, fy, posX, posY, pad) {
    pad = pad || 0;
    var bw = box.width + pad * 2, bh = box.height + pad * 2;
    var s = Math.max(bw / iw, bh / ih), w = iw * s, h = ih * s;
    return { x: box.left - pad + (bw - w) * (posX == null ? 0.5 : posX) + w * fx, y: box.top - pad + (bh - h) * (posY == null ? 0.5 : posY) + h * fy, scale: s };
  }

  /* ヒーロー: 土鍋の湯気 */
  function initSteam() {
    var hero = document.querySelector(".hero"), fig = document.querySelector(".hero__photo");
    if (!hero || STATIC) return;
    var layer = makeSteam(hero, "inset:0;width:100%;height:100%;z-index:3", { max: 90, alpha: 0.11 });
    var mobile = window.matchMedia("(max-width: 900px)");
    tickers.push(function () {
      if (!document.body.classList.contains("is-open") || !inView(hero)) return;
      // 写真はスクロールよりゆっくり動かし、長く画面に残す(スマホは半分の速さ)
      var svg = fig.querySelector(".blob-svg");
      if (svg) svg.style.transform = "translate3d(0," + (window.scrollY * (mobile.matches ? 0.5 : 0.22)).toFixed(1) + "px,0)";
      var b = (svg || fig).getBoundingClientRect();
      var pt = coverPoint(b, 1536, 1024, 0.61, 0.5, 0.5, 0.5, Math.max(b.width, b.height) * 0.18);
      layer.tick([{ x: pt.x, y: pt.y, spread: 1536 * pt.scale * 0.13, rate: 0.7 }]);
    });
  }

  /* フッター: ロゴの湯気の先から、本物の湯気が続いて昇る */
  function initFooterSteam() {
    var foot = document.querySelector(".site-footer"), logo = document.querySelector(".site-footer__logo img");
    if (!foot || !logo || STATIC) return;
    foot.style.position = "relative";
    // 夜の地に、ロゴの「u」から白い湯気が立ちのぼる(吹ける)
    var layer = makeSteam(foot, "left:0;top:0;width:100%;height:100%;z-index:1", { max: 90, alpha: 0.12, scale: 0.4, rise: true });
    tickers.push(function () {
      if (!inView(foot)) return;
      var b = logo.getBoundingClientRect();
      layer.tick([{ x: b.left + b.width * 0.37, y: b.top + b.height * 0.05, spread: 2, rate: 0.45 }]);
    });
  }

  /* 席の写真: それぞれの湯気(data-steam="x,y,広がり,量" 写真の中の位置を0〜1で) */
  function initSeatSteam() {
    if (STATIC) return;
    document.querySelectorAll(".seat__photo[data-steam]").forEach(function (fig) {
      var v = fig.getAttribute("data-steam").split(",").map(parseFloat);
      var iw = +fig.getAttribute("data-iw"), ih = +fig.getAttribute("data-ih");
      fig.style.position = "relative";
      var layer = makeSteam(fig, "left:-15%;top:-45%;width:130%;height:150%;z-index:2", { max: 70, alpha: 0.12 });
      tickers.push(function () {
        if (!inView(fig, 100)) return;
        var b = fig.getBoundingClientRect();
        var pt = coverPoint(b, iw, ih, v[0], v[1], 0.5, 0.5, Math.max(b.width, b.height) * 0.18);
        layer.tick([{ x: pt.x, y: pt.y, spread: iw * pt.scale * v[2], rate: v[3] }]);
      });
    });
  }

  /* ---------- 6. 炊飯の20分(スクロール＝時間。画面いっぱいのタイムラプス)
     動画(assets/video/timelapse.mp4)があれば再生位置をスクロールで動かす。
     無ければ同じ構図の写真5枚を時刻に合わせて重ねて切り替える */
  function initCook() {
    var sec = document.querySelector(".cook");
    if (!sec) return;
    var $ = function (s) { return sec.querySelector(s); };
    var minEl = $("[data-min]"), secEl = $("[data-sec]"), heatEl = $("[data-heat]");
    var dial = $(".cook__dial-fg"), bar = $("[data-bar]"), say = $("[data-say]");
    var framesWrap = $("[data-frames]");
    var frames = Array.prototype.map.call(sec.querySelectorAll("[data-frame]"), function (img) {
      return { el: img, at: parseFloat(img.getAttribute("data-at")) };
    });
    // 写真ごとに違う湯気模様で溶かす(下から上へ向かって現れる)
    var fdefs = svgEl("svg", { width: "0", height: "0", "aria-hidden": "true", style: "position:absolute" });
    document.body.appendChild(fdefs);
    frames.forEach(function (fr, k) {
      fr.fid = "cook-steam-" + k;
      var f = svgEl("filter", { id: fr.fid, x: "0", y: "0", width: "100%", height: "100%", "color-interpolation-filters": "sRGB" }, fdefs);
      svgEl("feImage", { href: NOISE, preserveAspectRatio: "none", result: "noise" }, f);
      svgEl("feColorMatrix", { in: "noise", type: "matrix", values: "0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  " + (k % 2 ? "0 1 0 0 0" : "1 0 0 0 0"), result: "m" }, f);
      var ct = svgEl("feComponentTransfer", { in: "m", result: "th" }, f);
      fr.alpha = svgEl("feFuncA", { type: "linear", slope: "1.6", intercept: "-1.6" }, ct);
      svgEl("feComposite", { in: "SourceGraphic", in2: "th", operator: "in" }, f);
    });
    var cookSteam = STATIC ? null : makeSteam(sec.querySelector(".cook__sticky"), "inset:0;width:100%;height:100%;z-index:1", { max: 160, alpha: 0.12 });
    var video = $("[data-video]"), hasVideo = false;
    var stages = sec.querySelectorAll(".cook__stages li");
    var heatLabels = ["弱火", "強火", "弱火", "火を止めて、蒸らす", "炊けました"];
    var lastStage = -1, mSmooth = 0;

    if (video && video.getAttribute("data-src") && !STATIC) {
      video.addEventListener("loadedmetadata", function () { hasVideo = true; sec.classList.add("has-video"); });
      video.src = video.getAttribute("data-src"); // 無ければ error になり写真のまま
    }

    function setStage(idx) {
      if (idx === lastStage) return;
      lastStage = idx;
      stages.forEach(function (li, i) {
        li.classList.toggle("is-active", i === idx);
        li.classList.toggle("is-past", i < idx);
      });
      heatEl.textContent = heatLabels[idx];
      var text = stages[idx].querySelector(".c").innerHTML.replace(/<br\s*\/?>/gi, "\n");
      say.innerHTML = "";
      text.split("\n").forEach(function (line, li) {
        var row = document.createElement("span");
        row.style.display = "block";
        line.split("").forEach(function (ch, i) {
          var s = document.createElement("span");
          s.className = "w"; s.textContent = ch;
          s.style.setProperty("--i", i + li * 6);
          row.appendChild(s);
        });
        say.appendChild(row);
      });
    }

    function render(m) {
      setStage(m < 5 ? 0 : m < 12 ? 1 : m < 16 ? 2 : m < 19.9 ? 3 : 4);
      var mm = Math.floor(m), ss = Math.floor((m - mm) * 60);
      minEl.textContent = (mm < 10 ? "0" : "") + mm;
      secEl.textContent = (ss < 10 ? "0" : "") + ss;
      dial.style.strokeDashoffset = (100 - (m / 20) * 100).toFixed(2);
      bar.style.transform = "scaleX(" + (m / 20).toFixed(4) + ")";

      if (hasVideo && video.duration) {
        var t = (m / 20) * (video.duration - 0.05);
        if (Math.abs(video.currentTime - t) > 0.03) video.currentTime = t;
      } else {
        // 写真の重ね: 次の写真を上から少しずつ濃くする
        for (var i = 1; i < frames.length; i++) {
          var a = frames[i - 1].at, b = frames[i].at;
          // 区間のほぼ全体を使って、ゆっくり溶け合う(湯気の模様はうっすら残る程度)
          var k = clamp((m - (a + (b - a) * 0.08)) / ((b - a) * 0.88), 0, 1);
          k = k * k * (3 - 2 * k);
          var fr = frames[i];
          if (k <= 0.001) { fr.el.style.opacity = 0; fr.el.style.filter = ""; }
          else if (k >= 0.999) { fr.el.style.opacity = 1; fr.el.style.filter = ""; }
          else {
            fr.el.style.opacity = 1;
            fr.alpha.setAttribute("intercept", (-1.6 + k * 2.6).toFixed(3));
            fr.el.style.filter = "url(#" + fr.fid + ")";
          }
        }
      }
      // ゆっくり寄っていくカメラ＋沸騰中のかすかな揺れ(早送りの手触り)
      var zoom = 1.01 + (m / 20) * 0.05;
      framesWrap.style.transform = "scale(" + zoom.toFixed(4) + ")"; // ゆっくり寄るカメラだけ
      // 吹ける湯気: 蓋の穴から(量は火加減しだい)。蓋が開いたら鍋の口全体から
      var vb = framesWrap.getBoundingClientRect();
      var open = clamp((m - 19) / 1, 0, 1);
      var pt = coverPoint(vb, 1536, 1024, lerp(0.585, 0.47, open), lerp(0.31, 0.4, open), 0.5, 0.42);
      var amt = m < 5 ? 0.12 : m < 12 ? 1 : m < 16 ? 0.35 : m < 19 ? 0.08 : 0.08 + open * 1.4;
      cookSteam.tick([{ x: pt.x, y: pt.y, spread: 1536 * pt.scale * lerp(0.008, 0.12, open), rate: amt, a: 0.9 }]);
    }

    if (STATIC) { frames.forEach(function (f, i) { f.el.style.opacity = i === frames.length - 1 ? 1 : 0; }); return; }
    render(0);
    tickers.push(function () {
      if (!inView(sec)) return;
      var p = progressOf(sec);
      sec.classList.toggle("is-leaving", p > 0.965);
      // スクロール→時刻。17分から先(火を止めて蓋を開ける所)はゆっくり進める
      var q = clamp((p - 0.02) / 0.9, 0, 1);
      var target = q < 0.66 ? q / 0.66 * 17 : 17 + (q - 0.66) / 0.34 * 3;
      mSmooth = lerp(mSmooth, target, 0.09);
      if (Math.abs(mSmooth - target) < 0.002) mSmooth = target;
      render(mSmooth);
    });
  }

  /* ---------- 7. 店主の話: スクロールで1文字ずつ灯る ---------- */
  function initIlluminate() {
    var el = document.querySelector("[data-illuminate]");
    if (!el) return;
    var sentences = el.innerHTML.split(/<br[^>]*>/i);
    el.innerHTML = "";
    var chars = [];
    sentences.forEach(function (sentence) {
      var clean = sentence.replace(/<[^>]*>/g, "").trim();
      if (!clean) return;
      var line = document.createElement("span");
      line.className = "story__line";
      clean.split("").forEach(function (c) {
        var sp = document.createElement("span");
        sp.className = "ch"; sp.textContent = c;
        line.appendChild(sp);
        chars.push(sp);
      });
      el.appendChild(line);
    });
    if (STATIC) return;
    var sec = document.querySelector(".story");
    var lastN = -1;
    tickers.push(function () {
      if (!inView(sec)) return;
      var n = Math.round(clamp((progressOf(sec) - 0.05) / 0.8, 0, 1) * chars.length);
      if (n === lastN) return;
      lastN = n;
      chars.forEach(function (c, i) { c.classList.toggle("is-on", i < n); });
    });
  }

  /* ---------- 8. 献立デッキ: 扇状に重なり、1枚ずつめくれる ---------- */
  function initDeck() {
    var sec = document.querySelector(".menu");
    var stage = document.querySelector("[data-deck]");
    if (!sec || !stage || STATIC) return;
    var cards = Array.prototype.slice.call(stage.querySelectorAll(".card"));
    var n = cards.length;
    var cap = document.querySelector(".menu__caption");
    var capName = cap.querySelector("[data-cap-name]"), capPrice = cap.querySelector("[data-cap-price]");
    var capDesc = cap.querySelector("[data-cap-desc]"), capIdx = cap.querySelector("[data-idx]");
    var cur = 0, front = -1;
    var P0 = 0.04, P1 = 0.92;

    var scrollAnim = 0;
    function stopScrollAnim() {
      if (scrollAnim) { cancelAnimationFrame(scrollAnim); scrollAnim = 0; }
    }
    ["wheel", "touchstart", "pointerdown"].forEach(function (ev) {
      window.addEventListener(ev, stopScrollAnim, { passive: true });
    });
    window.addEventListener("keydown", function (e) {
      if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].indexOf(e.key) !== -1) stopScrollAnim();
    }, { passive: true });
    function floatScrollTo(targetY, duration) {
      stopScrollAnim();
      var startY = window.scrollY;
      var diff = targetY - startY;
      if (Math.abs(diff) < 2) return;
      var startTime = performance.now();
      function step(now) {
        var t = clamp((now - startTime) / duration, 0, 1);
        // ふわっと始まり、ゆっくり着地するイージング
        var ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        window.scrollTo({ top: startY + diff * ease, behavior: "instant" });
        if (t < 1) scrollAnim = requestAnimationFrame(step);
        else scrollAnim = 0;
      }
      scrollAnim = requestAnimationFrame(step);
    }

    function scrollForIndex(i) {
      var top = sec.getBoundingClientRect().top + window.scrollY;
      var range = sec.offsetHeight - vh;
      return top + range * (P0 + (i / (n - 1)) * (P1 - P0)) + 2;
    }
    var nextBtn = document.querySelector("[data-deck-next]");
    function go(i) {
      if (i >= n) {
        var nextSec = document.getElementById("seats");
        var targetY = nextSec
          ? nextSec.getBoundingClientRect().top + window.scrollY
          : sec.getBoundingClientRect().top + window.scrollY + sec.offsetHeight;
        floatScrollTo(targetY, 1000);
        return;
      }
      window.scrollTo({ top: scrollForIndex(clamp(i, 0, n - 1)), behavior: "smooth" });
    }
    document.querySelector("[data-deck-prev]").addEventListener("click", function () { go(front - 1); });
    nextBtn.addEventListener("click", function () { go(front + 1); });
    stage.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight") { e.preventDefault(); go(front + 1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); go(front - 1); }
    });

    // 横ドラッグでもめくれる(縦はふつうのスクロール)
    var drag = null;
    // ドラッグでめくるのはマウスだけ。指は普通のスクロールに任せる(取り合いになって固まるため)
    stage.addEventListener("pointerdown", function (e) {
      if (e.pointerType !== "mouse") return;
      drag = { x: e.clientX, y0: window.scrollY }; stage.setPointerCapture(e.pointerId);
    });
    stage.addEventListener("pointermove", function (e) {
      if (!drag) return;
      var per = (sec.offsetHeight - vh) * (P1 - P0) / (n - 1);
      var dx = e.clientX - drag.x;
      window.scrollTo(0, drag.y0 - dx / (stage.clientWidth * 0.45) * per);
    });
    function endDrag() {
      if (!drag) return;
      drag = null;
      go(Math.round(cur));
    }
    stage.addEventListener("pointerup", endDrag);
    stage.addEventListener("pointercancel", endDrag);

    function setFront(i) {
      if (i === front) return;
      front = i;
      var c = cards[i];
      capName.textContent = c.getAttribute("data-name");
      capPrice.textContent = c.getAttribute("data-price");
      capDesc.textContent = c.getAttribute("data-desc");
      capIdx.textContent = (i + 1 < 10 ? "0" : "") + (i + 1);
      cap.classList.remove("is-writing");
      void cap.offsetWidth; // アニメーションを最初から
      cap.classList.add("is-writing");
      cards.forEach(function (card, k) { card.setAttribute("aria-hidden", k === i ? "false" : "true"); });
      nextBtn.setAttribute("aria-label", i === n - 1 ? "次のセクションへ" : "次の献立");
    }

    // 札ごとに違うノイズで溶かす(湯気のランダムさ)
    var defs = svgEl("svg", { width: "0", height: "0", "aria-hidden": "true", style: "position:absolute" });
    document.body.appendChild(defs);
    var drift = [], steam = cards.map(function (card, k) {
      drift.push(k % 2 ? 1 : -1);
      var id = "steam-" + k;
      var f = svgEl("filter", { id: id, x: "-20%", y: "-30%", width: "140%", height: "160%", "color-interpolation-filters": "sRGB" }, defs);
      svgEl("feImage", { href: NOISE, preserveAspectRatio: "none", result: "noise" }, f);
      var disp = svgEl("feDisplacementMap", { in: "SourceGraphic", in2: "noise", scale: "0", xChannelSelector: "R", yChannelSelector: "G", result: "d" }, f);
      svgEl("feColorMatrix", { in: "noise", type: "matrix", values: "0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  " + (k % 2 ? "0 1 0 0 0" : "1 0 0 0 0"), result: "m" }, f);
      var ct = svgEl("feComponentTransfer", { in: "m", result: "th" }, f);
      var alpha = svgEl("feFuncA", { type: "linear", slope: "9", intercept: "1" }, ct);
      svgEl("feComposite", { in: "d", in2: "th", operator: "in" }, f);
      return { id: id, disp: disp, alpha: alpha };
    });

    var vw = window.innerWidth;
    window.addEventListener("resize", function () { vw = window.innerWidth; });
    function layout() {
      var unit = Math.min(vw, 1400);
      cards.forEach(function (card, i) {
        var d = i - cur;
        var tr, op = 1, br = 1;
        if (d >= 0) {
          // 奥の札: 右上へずれながら、少しずつ倒れて暗くなる
          var x = d * unit * 0.034, y = -d * unit * 0.026, z = -d * 140;
          tr = "translate3d(" + x.toFixed(1) + "px," + y.toFixed(1) + "px," + z.toFixed(1) + "px) rotateZ(" + (d * 4.2).toFixed(2) + "deg) rotateX(" + (d * 7).toFixed(2) + "deg)";
          br = 1 - Math.min(d, 6) * 0.13;
          op = d > 4.6 ? clamp(5.6 - d, 0, 1) : 1;
        } else {
          // めくった札: 湯気のように、まだらに溶けながら上へ昇って消える
          var e = clamp(-d, 0, 1);
          var dr = drift[i];
          tr = "translate3d(" + (dr * e * unit * 0.03).toFixed(1) + "px," + (-e * vh * 0.16).toFixed(1) + "px," + (e * 60).toFixed(1) + "px) rotateZ(" + (dr * e * 4).toFixed(2) + "deg) scale(" + (1 + e * 0.05).toFixed(3) + ")";
          op = isFine ? (e >= 0.999 ? 0 : 1) : 1 - e;   // スマホは重い溶かし加工の代わりにフェード
        }
        card.style.transform = tr;
        card.style.opacity = op.toFixed(3);
        card.style.setProperty("--dim", (1 - br).toFixed(3));   // 奥の札は黒い膜で暗く(フィルターより軽い)
        var fl = "";
        if (isFine && d < 0 && d > -1) {
          var ee = -d, f = steam[i];
          f.disp.setAttribute("scale", (ee * 60).toFixed(1));
          f.alpha.setAttribute("intercept", (0.5 - 9 * (-0.15 + ee * 1.1)).toFixed(3));
          fl = "url(#" + f.id + ")";
        }
        card.style.filter = fl;
        card.style.zIndex = String(100 - Math.round(d * 10));
        card.style.visibility = op < 0.01 ? "hidden" : "visible";
      });
    }
    setFront(0);
    layout();
    tickers.push(function () {
      if (!inView(sec)) return;
      var p = progressOf(sec);
      var target = clamp((p - P0) / (P1 - P0), 0, 1) * (n - 1);
      cur = lerp(cur, target, isFine ? 0.05 : 0.14); // ホイールは一気に回しても札がゆっくり追う。指の操作はそのまま追う
      if (Math.abs(cur - target) < 0.001) cur = target;
      setFront(clamp(Math.round(cur), 0, n - 1));
      layout();
      steamTick();
    });

    // 湯気: 手前の札の器から立ちのぼり、めくった札は湯気になって消える(吹ける)
    var layer = makeSteam(sec.querySelector(".menu__sticky"), "inset:0;width:100%;height:100%;z-index:2", { max: 160, alpha: 0.09 });
    var lastE = cards.map(function () { return 0; });
    function steamTick() {
      var fc = cards[front].getBoundingClientRect();
      cards.forEach(function (card, i) {
        var e = clamp(cur - i, 0, 1), de = e - lastE[i];
        lastE[i] = e;
        if (de > 0.002 && e < 1) layer.burst(card.getBoundingClientRect(), Math.min(isFine ? 6 : 3, Math.ceil(de * (isFine ? 70 : 35))), 0.3 + e * 0.7);
      });
      layer.tick([{ x: fc.left + fc.width * 0.5, y: fc.top + fc.height * 0.4, spread: fc.width * 0.1, rate: 0.35, a: 0.6 }]);
    }
  }

  /* ---------- 9. リビール ---------- */
  function initReveal() {
    var targets = document.querySelectorAll(".js-reveal");
    if (STATIC || !("IntersectionObserver" in window)) {
      targets.forEach(function (el) { el.classList.add("is-inview"); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("is-inview"); io.unobserve(e.target); }
      });
    }, { rootMargin: "0px 0px -12% 0px" });
    targets.forEach(function (el) { io.observe(el); });
  }

  /* ヘッダー: スクロールで背景、夜のセクションでは色を反転 */
  function initHeader() {
    var header = document.querySelector(".site-header");
    var nights = document.querySelectorAll(".menu, .cook, .site-footer");
    function update() {
      header.classList.toggle("is-scrolled", window.scrollY > 40);
      var on = false;
      nights.forEach(function (n) { var r = n.getBoundingClientRect(); if (r.top < 60 && r.bottom > 60) on = true; });
      header.classList.toggle("is-night", on);
    }
    update();
    window.addEventListener("scroll", update, { passive: true });
  }

  /* ハンバーガー(aria-expanded連動) */
  function initNav() {
    var btn = document.querySelector(".nav-toggle");
    var nav = document.querySelector(".global-nav");
    btn.addEventListener("click", function () {
      var open = nav.classList.toggle("is-open");
      document.querySelector(".site-header").classList.toggle("is-menu-open", open);
      btn.setAttribute("aria-expanded", String(open));
      btn.setAttribute("aria-label", open ? "メニューを閉じる" : "メニューを開く");
      document.body.style.overflow = open ? "hidden" : "";
    });
    nav.querySelectorAll("a").forEach(function (a) {
      a.addEventListener("click", function () {
        nav.classList.remove("is-open");
        document.querySelector(".site-header").classList.remove("is-menu-open");
        btn.setAttribute("aria-expanded", "false");
        btn.setAttribute("aria-label", "メニューを開く");
        document.body.style.overflow = "";
      });
    });
  }

  /* 予約フォーム: 検証のみ。架空店なので送信はしない */
  function initForm() {
    var form = document.querySelector(".js-reserve-form");
    if (!form) return;
    var dateEl = form.querySelector("#r-date");
    var today = new Date();
    var iso = today.getFullYear() + "-" + String(today.getMonth() + 1).padStart(2, "0") + "-" + String(today.getDate()).padStart(2, "0");
    dateEl.min = iso;
    var rules = {
      "r-date": function (v) { return v ? "" : "日にちを選んでください"; },
      "r-time": function (v) { return v ? "" : "入店の時刻を選んでください"; },
      "r-name": function (v) { return v.trim() ? "" : "お名前を入力してください"; }
    };
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var hp = form.querySelector(".form__hp input");
      if (hp && hp.value) return;
      var firstBad = null;
      Object.keys(rules).forEach(function (id) {
        var field = form.querySelector("#" + id);
        var msg = rules[id](field.value);
        field.setAttribute("aria-invalid", msg ? "true" : "false");
        form.querySelector('[data-error-for="' + id + '"]').textContent = msg;
        if (msg && !firstBad) firstBad = field;
      });
      if (firstBad) { firstBad.focus(); return; }
      var btn = form.querySelector('[type="submit"]');
      btn.disabled = true;
      btn.textContent = "席を取りました";
      form.querySelector(".reserve__done").hidden = false;
    });
  }

  /* カーソル(マウス環境のみ): お米ひと粒＋湯気の筆あと
     動いた跡は一本の湯気の筋になり、ゆらぎながら昇って消える。止まると粒の上から一筋だけ立つ */
  function initCursor() {
    if (!isFine || STATIC) return;
    var wrap = document.querySelector(".cursor");
    var grain = wrap.querySelector(".cursor__dot");
    var ring = wrap.querySelector(".cursor__ring");
    if (ring) ring.remove();
    var cv = document.createElement("canvas");
    cv.className = "cursor__steam";
    wrap.insertBefore(cv, grain);
    var ctx = cv.getContext("2d");
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    function fit() { cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    fit(); window.addEventListener("resize", fit);

    var mx = -100, my = -100, lx = -100, ly = -100, ang = -0.5, sc = 1;
    var pts = [], dark = false, hover = false, frame = 0, moved = false;
    function add(x, y, max) { pts.push({ x: x, y: y, life: 0, max: max, ph: Math.random() * 6 }); if (pts.length > 90) pts.shift(); }
    window.addEventListener("pointermove", function (e) {
      mx = e.clientX; my = e.clientY;
      if (!moved) { lx = mx; ly = my; moved = true; }
      var dx = mx - lx, dy = my - ly, dist = Math.hypot(dx, dy);
      if (dist > 5) {
        var steps = Math.min(6, Math.ceil(dist / 9));
        for (var k = 1; k <= steps; k++) add(lx + dx * k / steps, ly + dy * k / steps, 110);
        ang = lerp(ang, Math.atan2(dy, dx) + Math.PI / 2, 0.25);
        lx = mx; ly = my;
      }
    });
    document.addEventListener("pointerover", function (e) {
      hover = !!e.target.closest("a, button, [data-deck], select, input, label");
      wrap.classList.toggle("is-hover", hover);
    });
    tickers.push(function () {
      frame++;
      if (frame % 8 === 0 && moved) {
        var el = document.elementFromPoint(mx, my);
        dark = !!(el && el.closest(".cook, .menu, .site-footer, .contrast__item--after, .site-header.is-night"));
        wrap.classList.toggle("is-dark", dark);
      }
      // 止まっていても、粒の上から細い一筋
      if (moved && frame % 4 === 0) add(mx + Math.sin(time * 1.2) * 2.5, my - 14 * sc, hover ? 120 : 95);
      sc = lerp(sc, hover ? 1.7 : 1, 0.15);
      grain.style.transform = "translate(" + mx + "px," + my + "px) rotate(" + (ang * 57.3).toFixed(1) + "deg) scale(" + sc.toFixed(3) + ")";

      ctx.clearRect(0, 0, innerWidth, innerHeight);
      for (var i = pts.length - 1; i >= 0; i--) {
        var p = pts[i];
        p.life++;
        if (p.life >= p.max) { pts.splice(i, 1); continue; }
        p.y -= 0.16 + p.life * 0.005;                       // ゆっくり昇る
        p.x += Math.sin(p.life * 0.035 + p.ph) * 0.25;      // ゆったりゆらぐ
      }
      if (pts.length < 2) return;
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      // 湯気は白。明るい紙の上では、外側にごく薄い影を添えて白を見せる(茶色で描くと煙に見える)
      var wMax = hover ? 18 : 12, aMax = dark ? 0.12 : 0.2;
      for (var pass = 0; pass < 2; pass++) {                 // 0: 太く薄いにじみ(影) / 1: 白い芯
        ctx.strokeStyle = pass || dark ? "rgb(255,252,247)" : "rgb(150,112,84)";
        for (var n = 1; n < pts.length - 1; n++) {
          var a = pts[n - 1], b = pts[n], c = pts[n + 1];
          if (Math.hypot(b.x - a.x, b.y - a.y) > 60) continue; // 離れた点はつながない
          var t = 1 - b.life / b.max;
          var al = Math.sin(t * Math.PI * 0.5 + 0.05) * aMax * Math.min(1, b.life / 6);
          ctx.globalAlpha = pass ? al : al * (dark ? 0.35 : 0.1);
          ctx.lineWidth = pass ? 1 + (1 - t) * wMax * 0.35 : 3 + (1 - t) * wMax; // 昇るほど太く薄く広がる
          ctx.beginPath();
          ctx.moveTo((a.x + b.x) / 2, (a.y + b.y) / 2);
          ctx.quadraticCurveTo(b.x, b.y, (b.x + c.x) / 2, (b.y + c.y) / 2);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    });
  }

  /* 停止ボタン(reduced-motion環境のみ表示)。押すと静的表示で読み込み直す */
  function initMotionStop() {
    var btn = document.querySelector(".motion-stop");
    if (STATIC) btn.textContent = "アニメーションを再生する";
    btn.addEventListener("click", function () {
      try { sessionStorage.setItem("yuge-motion", STATIC ? "on" : "off"); } catch (e) {}
      location.reload();
    });
  }

  /* ---------- 1本のループ ---------- */
  function loop(now) {
    time = now / 1000;
    var y = window.scrollY;
    scrollVel = lerp(scrollVel, Math.abs(y - lastY), 0.05); // 急な変化は拾わず、ゆっくり
    lastY = y;
    for (var i = 0; i < tickers.length; i++) tickers[i]();
    requestAnimationFrame(loop);
  }

  document.addEventListener("DOMContentLoaded", function () {
    initLoader();
    initBlobs();
    initWaves();
    initSteam();
    initSeatSteam();
    initFooterSteam();
    initCook();
    initIlluminate();
    initDeck();
    initReveal();
    initHeader();
    initNav();
    initForm();
    initCursor();
    initMotionStop();
    requestAnimationFrame(loop);
  });
})();
