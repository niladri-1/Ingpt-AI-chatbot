# InGPT

AI chat assistant built with Next.js 16, TypeScript, Tailwind CSS and Google Gemini (free tier compatible).

## Setup

```bash
npm install
cp .env.example .env.local   # set GEMINI_API_KEY (https://aistudio.google.com/apikey)
npm run dev
```

Requires Node.js 22+.

## Environment

| Variable | Required | Description |
| --- | --- | --- |
| `GEMINI_API_KEY` | yes | Server-only key. Never prefix with `NEXT_PUBLIC_`. |
| `GEMINI_MODELS` | no | Comma-separated model fallback chain. |
| `RATE_LIMIT_GLOBAL` | no | Whole-app requests per minute (default 30). |
| `TRUST_PROXY` | no | `1` behind your own reverse proxy to enable per-IP limits. Automatic on Vercel. |

## Scripts

`dev` · `build` · `start` · `lint` · `typecheck` · `test`
