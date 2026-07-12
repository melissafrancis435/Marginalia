/* preloader.js — shows a branded preloader until the page has fully loaded,
   with a minimum display time so it never flickers on fast connections. */
(function () {
  const MIN_DISPLAY_MS = 600;
  const start = Date.now();
  const el = document.getElementById("preloader");
  if (!el) return;

  function hide() {
    const elapsed = Date.now() - start;
    const wait = Math.max(MIN_DISPLAY_MS - elapsed, 0);
    setTimeout(() => {
      el.classList.add("hidden");
      setTimeout(() => el.remove(), 550);
    }, wait);
  }

  if (document.readyState === "complete") {
    hide();
  } else {
    window.addEventListener("load", hide);
    // Safety net in case the load event is delayed by a slow third-party request
    setTimeout(hide, 6000);
  }
})();