# Quizly

**Study less randomly. Remember more.**

Quizly turns your notes, textbook photos, and PDFs into grounded quizzes and flashcards. Paste study material or upload a page, and get questions with answers, hints, and explanations linked back to your source.

## Features

- **Three input types**
  - Paste text notes.
  - Upload a photo (PNG, JPEG, or WebP).
  - Upload a PDF.
- **AI text extraction** — photos and PDFs are read by AI first. Blurry or unreadable pages are rejected with a clear message.
- **Flexible quiz settings**
  - Pick 3 to 20 questions.
  - Choose difficulty: easy, medium, hard, or mixed.
  - Choose format: multiple choice, true / false, fill in the blank, or mixed.
  - Add an optional subject name.
- **Grounded questions** — every question includes an explanation, a hint, and a source reference from your notes.
- **Quiz mode** — answer questions, bookmark hard ones, and see your score with a timed summary.
- **Review and retry** — review your mistakes, practice only the wrong questions, or retake the full quiz.
- **Flashcards** — each study set also makes flashcards. Mark cards that need more revision.
- **Library** — saved study sets stay in your browser. Rename or delete them at any time.
- **Bookmarks** — collect bookmarked questions across all sets and practice them together.
- **Sample study set** — try the app right away with built-in sample material.

## How it works

1. You paste notes or upload a photo or PDF.
2. The server sends the file to Google Gemini to extract the study text.
3. Gemini makes quiz questions and flashcards from that text.
4. The server checks the AI response and removes questions that do not have a correct answer, options, or explanation.
5. The quiz is saved in your browser, and you can start right away.

Quiz sets, flashcards, bookmarks, and quiz history are stored in `localStorage`. No account and no database are needed.

## Tech stack

- React 19 + TypeScript + Vite 8
- Tailwind CSS v4
- Express 5-style API server written in TypeScript, run with `tsx`
- Google Gemini API through the `@google/genai` SDK
- `lucide-react` icons

## Run locally

Needs Node.js 20 or newer.

```bash
npm install
cp .env.example .env
```

Open `.env` and set your Gemini API key:

```env
GEMINI_API_KEY="your-key-here"
```

Get a free key at https://aistudio.google.com/apikey. Then start the app:

```bash
npm run dev
```

The dev server serves both the API and the Vite frontend.

Live app: https://quizly-deploy.vercel.app

Other scripts:

- `npm run build` — build the frontend into `dist/`.
- `npm run lint` — type-check with `tsc --noEmit`.
- `NODE_ENV=production npm start` — serve the built `dist/` folder and the API from `server.ts`.

## API

| Method | Path | Use |
| --- | --- | --- |
| `GET` | `/api/health` | Check server status, provider name, and key setup. |
| `POST` | `/api/quiz/extract` | Read text from a photo or PDF. |
| `POST` | `/api/quiz/generate` | Make a quiz and flashcards from notes or a file. |

Limits: notes up to 100,000 characters, files under 10 MB, allowed types PNG, JPEG, WebP, and PDF.

## Project structure

```text
server.ts                  Express server and API routes
server/aiProvider.ts       Gemini provider, prompts, retry, and response checks
src/App.tsx                Main app and view routing
src/components/            Home, create, quiz, results, flashcards, library, bookmarks
src/utils/                 API client, quiz logic, storage, sample content
src/types.ts               Shared TypeScript types
```

## Notes

- Live quiz generation needs a valid `GEMINI_API_KEY`.
- Always check quiz answers against your course material.
- Uploaded files are sent to the Gemini API for reading. Do not upload private material you do not want to share with the AI provider.

## License

MIT. See [LICENSE](LICENSE).
