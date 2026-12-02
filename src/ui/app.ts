import "./styles/index.css";

// App entry point. Task 8.1 replaces this placeholder with the real shell and router.
export function mountApp(root: HTMLElement): void {
  const heading = document.createElement("h1");
  heading.textContent = "Zombie-Ready";
  root.replaceChildren(heading);
}

const root = document.getElementById("app");
if (root) {
  mountApp(root);
}