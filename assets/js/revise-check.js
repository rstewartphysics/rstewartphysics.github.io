/* "Revise for the test" I-can checklist on a topic hub (_includes/topic-hub-ui.html, hub.revise_test).
   The checklist is server-rendered; this only saves ticks (localStorage, this device only),
   keeps the counts and bar up to date, and runs the two-tap "Clear all ticks". */
(function () {
  "use strict";
  var sec = document.querySelector("[data-rt-store]");
  if (!sec) { return; }
  var KEY = sec.getAttribute("data-rt-store");
  var boxes = sec.querySelectorAll("input[data-rt-key]");
  var total = boxes.length;

  function load() {
    try { var s = JSON.parse(localStorage.getItem(KEY) || "{}"); return (s && typeof s === "object") ? s : {}; }
    catch (e) { return {}; }
  }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }

  var state = load();
  Array.prototype.forEach.call(boxes, function (cb) { cb.checked = !!state[cb.dataset.rtKey]; });

  function refresh() {
    var done = 0, per = {};
    Array.prototype.forEach.call(boxes, function (cb) {
      var l = cb.dataset.rtLesson;
      per[l] = per[l] || [0, 0];
      per[l][1]++;
      if (cb.checked) { done++; per[l][0]++; }
    });
    Object.keys(per).forEach(function (l) {
      var tag = sec.querySelector('[data-rt-count="' + l + '"]');
      tag.textContent = per[l][0] + "/" + per[l][1];   /* DRAFT round 5 (item 8): tick count */
      tag.classList.toggle("done", per[l][0] === per[l][1]);
    });
    var pct = total ? Math.round(done / total * 100) : 0;
    /* DRAFT round 4 (audit F): the count sits in the bar, and an empty bar says what to do */
    sec.querySelector(".rt-total").textContent = done ? "You can do " + done + " of " + total + "." : "0 of " + total + " ticked. Open I can to start.";
    sec.querySelector(".rt-bar > div").style.width = pct + "%";
  }

  sec.addEventListener("change", function (e) {
    var cb = e.target;
    if (!cb || !cb.dataset || !cb.dataset.rtKey) { return; }
    if (cb.checked) { state[cb.dataset.rtKey] = true; } else { delete state[cb.dataset.rtKey]; }
    save(state);
    refresh();
  });

  /* two taps, no confirm() dialog: the first arms the button, the second clears */
  var reset = sec.querySelector(".rt-reset"), armed = false, timer = null;
  reset.hidden = false;
  reset.addEventListener("click", function () {
    if (!armed) {
      armed = true;
      reset.classList.add("arm");
      reset.textContent = "Tap again to clear every tick";
      timer = setTimeout(function () {
        armed = false; reset.classList.remove("arm"); reset.textContent = "Clear all ticks";
      }, 4000);
      return;
    }
    clearTimeout(timer);
    armed = false;
    state = {};
    save(state);
    Array.prototype.forEach.call(boxes, function (cb) { cb.checked = false; });
    reset.classList.remove("arm");
    reset.textContent = "Clear all ticks";
    refresh();
  });

  refresh();
})();
