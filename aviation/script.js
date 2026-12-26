const toggle = document.querySelector(".menu-toggle");
const nav = document.querySelector(".topbar nav");
if (toggle && nav) {
  toggle.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    toggle.setAttribute("aria-expanded", String(open));
  });
}


// Progressive reveal for the Aviation landing page. Content remains visible if
// IntersectionObserver is unavailable or reduced motion is enabled.
(function () {
  "use strict";
  var elements = document.querySelectorAll(".aviation-home [data-reveal]");
  document.documentElement.classList.add("av-reveal-ready");
  if (!elements.length) return;
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduceMotion || !("IntersectionObserver" in window)) {
    elements.forEach(function (element) { element.classList.add("is-visible"); });
    return;
  }
  var observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -35px 0px" });
  elements.forEach(function (element) { observer.observe(element); });
})();
