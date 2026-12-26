# Maharaja Chinese Food Court

Online ordering app. Next.js (App Router, JavaScript) + Tailwind CSS + MongoDB (Mongoose) + Auth.js. Roles: admin, user.
Progress log: IMPLEMENTATION.md (update after every stage).

## Project Rules

- JavaScript only, no TypeScript.
- Functional components, React hooks.
- Tailwind only. Mobile-first.
- API routes return `{ success, data, error }`.
- Validate every API input with Zod.
- Never trust the client for prices, discounts or totals: recompute everything on the server from the DB.
- Protect routes by role in `middleware.js` and re-check the role inside every admin API.
- Passwords hashed with bcrypt. No secrets in code, use `.env`.
- Before writing code for any stage, state your understanding and wait for approval.
- After each stage: run `npm run build`, fix errors, then summarise what changed.
