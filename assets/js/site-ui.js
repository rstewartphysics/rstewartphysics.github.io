/* site-ui.js (DRAFT, site audit 2027 round 5): sets .ui-past-banner on <body> once the page banner has scrolled
   under the top bar, so the home badge and menu button switch from white-on-banner to ink-on-bar. */
(function () {
  "use strict";
  var b = document.querySelector(".band-banner");
  if (!b || !("IntersectionObserver" in window)) { document.body.classList.add("ui-past-banner"); return; }
  new IntersectionObserver(function (es) {
    document.body.classList.toggle("ui-past-banner", !es[0].isIntersecting);
  }, { rootMargin: "-70px 0px 0px 0px" }).observe(b);
})();
