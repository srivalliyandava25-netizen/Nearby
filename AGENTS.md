# AGENTS.md

## Project Overview

**HelloCity** — *"Stay, plan and reach on time"*. A web app for people visiting Bangalore for an interview or exam.

## Tech Stack

- **Frontend:** React (Vite) + Tailwind CSS in `/client`
- **Backend:** Node.js + Express in `/server`
- **Database:** MongoDB with Mongoose
- **AI:** Gemini API (`gemini-3.8-flash`)

## Core Features

- Login
- Trip form
- Stay suggestions
- AI day plan
- Auto re-plan

## UI & Design Rules

- **Mobile-first** layout
- **Primary color:** indigo
- **Font:** Inter
- **Components:** rounded cards, large buttons
- **States:** always handle loading, empty, and error states

## Working Rules

- Keep code simple and easy to maintain.
- **Never commit secrets** (API keys, database URIs, JWT secrets, credentials). Use `.env` files and keep them ignored by git.
- Do only what each prompt asks.
