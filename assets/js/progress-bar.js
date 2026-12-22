/*
 * Adapted from Pankaj Parashar's reading position indicator:
 * https://css-tricks.com/reading-position-indicator/
 */
window.addEventListener("load", () => setTimeout(progressBarSetup, 50), { once: true });

function progressBarSetup() {
  const progress = document.getElementById("progress");
  if (!progress) return;

  const native = "max" in document.createElement("progress");
  const navbar = native && document.getElementById("navbar");
  const containers = native && document.querySelectorAll(".progress-container");
  let previousTop, previousMax, previousValue;
  let measureNavbar = true;
  let scheduled = false;

  function update() {
    scheduled = false;
    // Read geometry before changing styles or attributes. Overflow can change
    // the scroll range without a corresponding ResizeObserver notification.
    const distance = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight) - window.innerHeight;
    const position = window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0;

    if (!native) {
      const width = distance > 0 ? (position / distance) * 100 : 0;
      if (width !== previousValue) progress.style.width = `${width}%`;
      previousValue = width;
      return;
    }

    if (measureNavbar) {
      measureNavbar = false;
      let top = 0;
      if (navbar) {
        const style = window.getComputedStyle(navbar);
        top = navbar.offsetHeight + parseFloat(style.marginTop || "0") + parseFloat(style.marginBottom || "0");
      }
      if (top !== previousTop) {
        containers.forEach((container) => (container.style.paddingTop = `${top}px`));
        progress.style.top = `${top}px`;
        previousTop = top;
      }
    }

    if (distance !== previousMax) progress.setAttribute("max", distance);
    if (position !== previousValue) progress.setAttribute("value", position);
    previousMax = distance;
    previousValue = position;
  }

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    if (window.requestAnimationFrame) window.requestAnimationFrame(update);
    else update();
  }

  function resize() {
    measureNavbar = true;
    schedule();
  }

  update();
  document.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", resize);
  if (native && "ResizeObserver" in window) {
    new ResizeObserver(schedule).observe(document.body);
    if (navbar) new ResizeObserver(resize).observe(navbar);
  }
}
