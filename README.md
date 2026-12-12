# Nightfall Todo

Create todos, search by title or description, edit todo details, and delete todos from the page.

## Run locally

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env` and set `MONGO_URI` to your MongoDB connection string.
3. Start the app with `npm run dev`, then open `http://localhost:3000`.

## Deploy to Vercel

Push the contents of this folder to the new todo-app repository, then import that repository into Vercel. Add `MONGO_URI` under the Vercel project's Environment Variables for the environments you will deploy, and redeploy. Do not commit `.env`; `.gitignore` excludes it.
