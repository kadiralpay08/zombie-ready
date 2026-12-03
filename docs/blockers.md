# Blockers

Open problems that stopped a task, or questions that need a decision. Each entry names the task, what went wrong and what was done instead.

## Open

None.

## Resolved

- **Task 1.1, Netlify and Node 26:** `netlify.toml` sets `NODE_VERSION = "26"`. Netlify's build docs say the build image can install any Node version that nvm can install (default 24), so Node 26 is supported. Not yet confirmed by a real Netlify deploy.