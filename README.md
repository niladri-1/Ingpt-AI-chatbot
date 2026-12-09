<div align="center">

# InGPT

**A minimal AI chat assistant powered by Google Gemini.**
Streaming answers · Markdown & code · Dark / light · Free-tier friendly

<br />

![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![Gemini](https://img.shields.io/badge/Google_Gemini-API-8E75B2?style=for-the-badge&logo=googlegemini&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-22+-5FA04E?style=for-the-badge&logo=nodedotjs&logoColor=white)

[**Live demo**](https://ingpt1.vercel.app) · [Report a bug](https://github.com/niladri-1/ingpt-ai-chatbot/issues) · [Request a feature](https://github.com/niladri-1/ingpt-ai-chatbot/issues)

</div>

<br />

## Features

- **Streaming responses** — tokens appear as Gemini writes them, with a stop button and one-click regenerate.
- **Rich Markdown** — tables, lists, links and syntax-highlighted code blocks with copy buttons.
- **Chat history** — saved in your browser, with rename, delete and multi-tab sync.
- **Dark and light themes** — follows your system, switchable any time.
- **Built for the free tier** — automatic model fallback and friendly rate-limit messages.
- **Safe by default** — the API key never reaches the browser; requests are validated and rate-limited.
- **Responsive and accessible** — mobile-first layout, keyboard friendly, reduced-motion aware.

## Quick start

```bash
git clone https://github.com/niladri-1/ingpt-ai-chatbot.git
cd ingpt-ai-chatbot
npm install
cp .env.example .env.local   # add your GEMINI_API_KEY
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Get a free key at [Google AI Studio](https://aistudio.google.com/apikey).

> Requires **Node.js 22+**.

## Environment variables

| Variable | Required | Description |
| --- | :---: | --- |
| `GEMINI_API_KEY` | Yes | Server-only Gemini key. Never prefix it with `NEXT_PUBLIC_`. |
| `GEMINI_MODELS` | No | Comma-separated model fallback chain. |
| `RATE_LIMIT_GLOBAL` | No | Whole-app requests per minute. Default `30`. |
| `TRUST_PROXY` | No | Set to `1` behind your own reverse proxy to enable per-IP limits. Automatic on Vercel. |

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Create a production build |
| `npm run start` | Run the production build |
| `npm run lint` | Lint with ESLint |
| `npm run typecheck` | Type-check with TypeScript |
| `npm test` | Run unit tests |

## Project structure

```text
app/
  api/chat/route.ts     Streaming chat endpoint
  page.tsx              Chat UI
components/             Sidebar, message bubble, input, code block
hooks/use-chats.ts      Chat state, streaming and persistence
lib/
  chat.ts               Shared types, limits and validation
  gemini.ts             Gemini client with model fallback
  rate-limit.ts         Per-client and global rate limiting
```

## Deploy

[![Deploy with Vercel](https://img.shields.io/badge/Deploy_with-Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://vercel.com/new/clone?repository-url=https://github.com/niladri-1/ingpt-ai-chatbot&env=GEMINI_API_KEY)

Add `GEMINI_API_KEY` in your Vercel project settings and deploy.

## Author

<div align="center">

### Niladri Chatterjee

Kolkata, West Bengal, India

[![LinkedIn](https://img.shields.io/badge/LinkedIn-niladri1-0A66C2?style=for-the-badge)](https://linkedin.com/in/niladri1)
[![GitHub](https://img.shields.io/badge/GitHub-niladri--1-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/niladri-1)
[![Portfolio](https://img.shields.io/badge/Portfolio-niladri1.vercel.app-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://niladri1.vercel.app)
[![Email](https://img.shields.io/badge/Email-code.niladri@gmail.com-EA4335?style=for-the-badge&logo=gmail&logoColor=white)](mailto:code.niladri@gmail.com)
[![Phone](https://img.shields.io/badge/Phone-+91_62965_54939-25D366?style=for-the-badge&logo=whatsapp&logoColor=white)](tel:+916296554939)

</div>

## License

Released under the [MIT License](LICENSE).

<div align="center">

If you like this project, consider giving it a ⭐

</div>