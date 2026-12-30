/* Living photo. Draws the hero photo through a small WebGL shader so the alpacas
   blink, flick an ear and duck behind the fence. The <img> underneath has an empty fence, so
   the brown alpaca is first seen popping up. Without WebGL, or with "reduce motion" switched
   on, visitors see the original photo with both of them in it.
   The brown alpaca and the white one's ear are cut-outs (tools/photo_masks.py) moving over
   what's behind them, so nothing else in the picture shifts. All positions below are pixels in the full-size photo. */
const VERT = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a,0.,1.); }`;
const FRAG = `#version 300 es
precision highp float;
uniform sampler2D photo, brownTex, earBack, earTex;
uniform vec2 size, view, crop; uniform float zoom;
uniform float ear, blink, duck, tilt;
out vec4 o;
vec2 turn(vec2 p, vec2 c, float a){ float s=sin(a), k=cos(a); p-=c; return c+vec2(k*p.x-s*p.y, s*p.x+k*p.y); }
void main(){
  vec2 p = vec2(gl_FragCoord.x, view.y-gl_FragCoord.y)*zoom + crop;
  vec3 c = texture(photo, p/size).rgb;
  float u = (p.x-835.)/80.;
  if (blink > 0. && abs(u) < 1.) {
    // a real eyelid: skin slides out from the crease and takes the lashes down with it
    float crease = 544.3+u*(-5.1+u*(11.9+u*(3.8+u*(24.8))));
    float rim = max(crease, 622.4+u*(5.5+u*(-24.4+u*(-5.5+u*(-11.1)))));
    float drop = (rim-4.-crease)*blink, edge = crease+drop;
    if (p.y > crease && p.y < rim+30.) {
      vec3 e = c;
      if (p.y < crease+30.) e = texture(photo, vec2(p.x, 2.*(crease+30.)-p.y)/size).rgb; // eye behind the lashes
      e = mix(e, c, smoothstep(rim-12., rim, p.y));
      e *= 1. - .45*smoothstep(12., 0., p.y-edge);                                       // shadow under the lid
      vec2 q = vec2(p.x, p.y-drop);
      vec3 skin = texture(photo, q/size).rgb * mix(.8, .94, smoothstep(0., 22., p.y-crease));
      e = mix(skin, e, smoothstep(edge-1.5, edge+1.5, p.y));
      vec3 lash = texture(photo, q/size).rgb;
      float hair = smoothstep(.33, .6, min(lash.r, min(lash.g, lash.b)))
                 * step(crease, q.y) * smoothstep(crease+30., crease+20., q.y);
      e = mix(e, lash*.93, hair);
      c = mix(c, e, smoothstep(1., .9, abs(u)) * smoothstep(0., .08, blink) * smoothstep(crease, crease+2., p.y));
    }
  }
  if (p.x > 420. && p.x < 940. && p.y < 520.) {
    // The top of the ear flicks and the lower part stays put. The cut-out is drawn over the
    // filled-in background all the time, even at rest, so the leaves never change.
    const vec2 at = vec2(420.,0.), span = vec2(520.,520.);
    const vec2 base = vec2(640.,455.);
    float up = length(p-base);
    vec2 q = (turn(p, base, ear*smoothstep(110., 300., up)) - at)/span;
    vec4 e = texture(earTex, q) * step(0.,q.x)*step(q.x,1.)*step(0.,q.y)*step(q.y,1.);
    vec3 swung = texture(earBack, (p-at)/span).rgb*(1.-e.a) + e.rgb;
    c = mix(c, swung, smoothstep(110., 180., up));
  }
  {
    // the brown alpaca is a cut-out that rises and ducks behind the fence
    const vec4 box = vec4(1470.,840.,1860.,1262.);
    vec2 b = turn(p - vec2(0., duck), vec2(1660.,1262.), tilt);
    vec2 q = (b-box.xy)/(box.zw-box.xy);
    if (p.y < 1226. + (p.x-1400.)*.0646 && b.y < 1226. + (b.x-1400.)*.0646
        && q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.) {
      vec4 e = texture(brownTex, q);
      c = c*(1.-e.a) + e.rgb;
    }
  }
  o = vec4(c, 1.);
}`;

const ease = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const pulse = (t, at, len) => (t < at || t > at + len) ? 0 : Math.sin((t - at) / len * Math.PI);

/* What the two hero alpacas are up to at time t (seconds) */
function antics(t) {
  // brown one: pops up the moment the page loads, looks round, ducks behind the fence,
  // shows its ears, pops back up
  const b = (t + 5.7) % 13, from = t < 1 ? 400 : 225; // 400 = right out of sight
  let duck = 0;
  if (b > 2.2) duck = 400 * ease((b - 2.2) / .35);
  if (b > 4.2) duck = 400 - 175 * ease((b - 4.2) / .5);
  if (b >= 5.7) duck = from * (1 - ease((b - 5.7) / .28));
  const wobble = b > 5.9 && b < 7.6 ? Math.sin((b - 5.9) * 13) * .055 * Math.exp(-(b - 5.9) * 2.4) : 0;
  const nosy = ease((b - 8) / .5) * (1 - ease((b - 10.4) / .6)) * .07;
  // white one: flicks an ear, blinks
  const e = t % 7.3, k = t % 5.1 - 4;
  return {
    duck, tilt: wobble + nosy,
    ear: pulse(e, 3, .3) * .09 + pulse(e, 3.38, .26) * .055,
    blink: k < 0 ? 0 : ease(k / .1) * (1 - ease((k - .15) / .18)), // quick down, slower up
  };
}

// Browsers keep photos for a week: raise V whenever a hero file changes, or returning
// visitors get new code with old cut-outs.
const V = "?v=9";
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

// No animation: show the original photo, brown alpaca included
const original = () => { document.querySelector(".hero-photo source").media = "all"; };

async function livePhoto(img, { size, focus, brownSrc, earSrc, earBackSrc }) {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.className = "live";
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "low-power" });
  if (!gl) throw "no WebGL";
  const [brown, earBack, ear] = await Promise.all([load(brownSrc), load(earBackSrc), load(earSrc), img.decode()]);

  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw gl.getProgramInfoLog(prog);
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(prog, "a"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const u = new Proxy({}, { get: (m, n) => m[n] ?? (m[n] = gl.getUniformLocation(prog, n)) });
  [["photo", img], ["brownTex", brown], ["earBack", earBack], ["earTex", ear]].forEach(([name, source], i) => {
    gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform1i(u[name], i);
  });
  gl.uniform2f(u.size, ...size);

  // Same crop as the image's object-fit: cover
  const fit = () => {
    const w = img.clientWidth, h = img.clientHeight, dpr = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const zoom = Math.min(size[0] / w, size[1] / h), [fx, fy] = focus();
    gl.uniform2f(u.view, canvas.width, canvas.height);
    gl.uniform1f(u.zoom, zoom / dpr);
    gl.uniform2f(u.crop, (size[0] - w * zoom) * fx, (size[1] - h * zoom) * fy);
    draw();
  };
  let time = 0, last = 0, visible = false, raf = 0;
  const draw = () => {
    const s = antics(time);
    gl.uniform1f(u.duck, s.duck); gl.uniform1f(u.tilt, s.tilt); gl.uniform1f(u.ear, s.ear);
    gl.uniform1f(u.blink, s.blink);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const tick = now => { time += Math.min(.05, (now - last) / 1000); last = now; draw(); raf = requestAnimationFrame(tick); };
  const update = () => {
    cancelAnimationFrame(raf);
    if (visible && !document.documentElement.classList.contains("still")) { last = performance.now(); raf = requestAnimationFrame(tick); }
  };
  canvas.addEventListener("webglcontextlost", () => { visible = false; update(); canvas.remove(); original(); });
  img.closest(".hero-photo").append(canvas);
  new ResizeObserver(fit).observe(img);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; update(); }).observe(canvas);
  addEventListener("motionchange", update);
}

if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const narrow = matchMedia("(max-width:900px)");
  livePhoto(document.querySelector(".hero-photo img"), {
    size: [1936, 1296], focus: () => narrow.matches ? [.6, .5] : [.5, .5],
    brownSrc: "media/herd/hero-brown.webp" + V,
    earSrc: "media/herd/hero-ear.webp" + V, earBackSrc: "media/herd/hero-ear-back.webp" + V,
  }).catch(e => { console.warn("Living photo off:", e); original(); });
}
