(() => {
  addBackToTop();
  const control = document.getElementById("back-to-top");
  if (!control) return;

  control.setAttribute("role", "button");
  control.setAttribute("aria-label", "Back to top");
  control.querySelector("svg")?.setAttribute("aria-hidden", "true");

  let wasHidden;
  const updateAccessibility = () => {
    const hidden = control.classList.contains("hidden");
    if (hidden === wasHidden) return;
    wasHidden = hidden;
    control.setAttribute("tabindex", hidden ? "-1" : "0");
    control.setAttribute("aria-hidden", String(hidden));
  };
  updateAccessibility();
  window.addEventListener("scroll", updateAccessibility, { passive: true });

  // Keep the initial slide-in and 15px clearance above the footer.
  window.addEventListener("load", () => {
    const fixed = document.querySelector(".fixed-bottom");
    const footer = fixed || document.querySelector(".sticky-bottom");
    if (!footer) return;

    const clearFooter = (height) => {
      const bottom = `${height + 15}px`;
      if (control.style.bottom !== bottom) control.style.bottom = bottom;
    };

    if (!window.IntersectionObserver || !window.ResizeObserver) {
      window.addEventListener(
        "scroll",
        () => {
          const height = footer.getBoundingClientRect().height;
          clearFooter(fixed || window.scrollY + window.innerHeight > document.body.scrollHeight - height ? height : 0);
        },
        { passive: true }
      );
      return;
    }

    // Measure the footer only when it enters the viewport or changes size.
    window.addEventListener(
      "scroll",
      () => {
        let visible = Boolean(fixed);
        if (!fixed) {
          new IntersectionObserver(
            (entries) => {
              const entry = entries[entries.length - 1];
              visible = entry.intersectionRatio > 0;
              clearFooter(visible ? entry.boundingClientRect.height : 0);
            },
            { threshold: Number.EPSILON }
          ).observe(footer);
        }
        new ResizeObserver(() => {
          if (visible) clearFooter(footer.getBoundingClientRect().height);
        }).observe(footer, { box: "border-box" });
      },
      { once: true, passive: true }
    );
  });

  control.addEventListener("keydown", (event) => {
    if (control.classList.contains("hidden") || (event.key !== "Enter" && event.key !== " ")) return;
    event.preventDefault();
    control.click();
  });
})();
