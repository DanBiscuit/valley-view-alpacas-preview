const $ = (s, el = document) => el.querySelector(s);
$("#yr").textContent = new Date().getFullYear();

// Mobile menu
const toggle = $(".nav-toggle"), nav = $("#nav");
const setMenu = open => { nav.classList.toggle("open", open); toggle.setAttribute("aria-expanded", open); };
toggle.addEventListener("click", () => setMenu(!nav.classList.contains("open")));
nav.addEventListener("click", e => { if (e.target.tagName === "A") setMenu(false); });
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && nav.classList.contains("open")) { setMenu(false); toggle.focus(); }
});

// Fleece colours: one panel open at a time
const fleeces = [...document.querySelectorAll(".fleece")];
const openFleece = f => fleeces.forEach(x => x.setAttribute("aria-expanded", x === f));
fleeces.forEach(f => {
  f.addEventListener("click", () => openFleece(f));
  f.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") openFleece(f); });
});

// Film: YouTube only loads once someone presses play
$("#film button").addEventListener("click", e => {
  const v = document.createElement("iframe");
  v.src = "https://www.youtube-nocookie.com/embed/ODBzgfVcJz8?autoplay=1&rel=0";
  v.title = "KMTV at Valley View Alpacas";
  v.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
  v.referrerPolicy = "strict-origin-when-cross-origin";
  e.currentTarget.replaceWith(v);
  v.focus();
});

// "Ask about …" buttons choose the matching option in the form
document.querySelectorAll("[data-about]").forEach(a =>
  a.addEventListener("click", () => { $("#f-about").value = a.dataset.about; }));

// Enquiry form: composes an email until worker.js has an /api/enquiry endpoint
$("#enquiry-form").addEventListener("submit", e => {
  e.preventDefault();
  const d = Object.fromEntries(new FormData(e.target));
  const phone = d.phone ? `Phone: ${d.phone}\n` : "";
  const body = `Name: ${d.name}\n${phone}Interested in: ${d.about}\n\n${d.message}`;
  location.href = "mailto:enquiries@valleyviewalpacas.co.uk?subject=" +
    encodeURIComponent(`Alpaca enquiry: ${d.about}`) + "&body=" + encodeURIComponent(body);
});

// ---- Movement ----
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const root = document.documentElement;
if (calm) root.classList.add("still");

// Pause buttons (hero and footer) stop everything that moves by itself
const pauseBtns = document.querySelectorAll(".pause");
pauseBtns.forEach(b => {
  b.hidden = calm;
  b.addEventListener("click", () => {
    const still = root.classList.toggle("still");
    pauseBtns.forEach(x => { x.setAttribute("aria-label", still ? "Play movement" : "Pause movement"); });
    dispatchEvent(new Event("motionchange"));
  });
});

// Fleece colours turn over on their own while on screen, until someone picks one
const strip = $("#fleeces");
let showing = false, picked = false;
new IntersectionObserver(([e]) => { showing = e.isIntersecting; }, { threshold: .5 }).observe(strip);
["pointerdown", "pointerenter", "focusin"].forEach(n => strip.addEventListener(n, () => { picked = true; }));
setInterval(() => {
  if (!showing || picked || document.hidden || root.classList.contains("still")) return;
  const i = fleeces.findIndex(f => f.getAttribute("aria-expanded") === "true");
  openFleece(fleeces[(i + 1) % fleeces.length]);
}, 3000);

// An alpaca walks from "come and meet them" to "take them home" as you scroll
const steps = $(".steps"), walker = $(".walker");
let stopWalking;
const walk = () => {
  const r = steps.getBoundingClientRect(), h = innerHeight;
  const done = Math.min(1, Math.max(0, (h * .85 - r.top) / (h * .6)));
  walker.style.transform = `translateX(${done * (r.width - walker.clientWidth)}px)`;
  [...steps.children].forEach((li, i) => li.classList.toggle("passed", done > i / 4 + .02));
  walker.style.setProperty("--walk", "running");
  clearTimeout(stopWalking);
  stopWalking = setTimeout(() => walker.style.setProperty("--walk", "paused"), 180);
};
if (calm) [...steps.children].forEach(li => li.classList.add("passed"));
else { addEventListener("scroll", walk, { passive: true }); addEventListener("resize", walk); walk(); }
