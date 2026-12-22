(() => {
  const button = document.querySelector("#navbar .navbar-toggler");
  const menu = button && document.getElementById(button.getAttribute("aria-controls"));
  if (!menu) return;

  button.addEventListener("click", () => {
    if (menu.classList.contains("collapsing")) return;
    const opening = !menu.classList.contains("show");
    button.classList.toggle("collapsed", !opening);
    button.setAttribute("aria-expanded", String(opening));

    // Start closing at the current pixel height before Bootstrap's transition to zero.
    if (!opening) {
      menu.style.height = `${menu.getBoundingClientRect().height}px`;
      void menu.offsetHeight;
    }
    menu.classList.remove("collapse", "show");
    menu.classList.add("collapsing");
    menu.style.height = opening ? "0px" : "";
    if (opening) {
      requestAnimationFrame(() => {
        menu.style.height = `${menu.scrollHeight}px`;
      });
    }

    window.setTimeout(() => {
      menu.classList.remove("collapsing");
      menu.classList.add("collapse");
      menu.classList.toggle("show", opening);
      menu.style.height = "";
    }, 350);
  });
})();
