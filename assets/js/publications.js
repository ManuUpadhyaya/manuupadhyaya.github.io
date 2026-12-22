document.querySelectorAll(".publications .links").forEach((links) => {
  const controls = links.querySelectorAll("button[aria-controls]");
  controls.forEach((trigger) => {
    trigger.addEventListener("click", () => {
      controls.forEach((control) => {
        // A video can stay open while the reader checks the abstract or citation.
        if (control !== trigger && control.classList.contains("video-toggle")) return;
        const panel = document.getElementById(control.getAttribute("aria-controls"));
        if (!panel) return;

        const open = control === trigger && !panel.classList.contains("open");
        panel.classList.toggle("open", open);
        panel.inert = !open;
        control.setAttribute("aria-expanded", String(open));
      });
    });
  });
});
