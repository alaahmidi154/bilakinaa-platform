<div align="center">

<img src="public/bila%20kinaa%20logo.png" alt="Bila Kinaa logo" width="110"/>

# Bila Kinaa · بلا قناع

**An Arabic (RTL) media platform for investigative videos and articles, with a confidential complaint assistant and a full admin dashboard.**

![Angular](https://img.shields.io/badge/Angular_19-DD0031?style=for-the-badge&logo=angular&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3FCF8E?style=for-the-badge&logo=supabase&logoColor=white)
![Deno](https://img.shields.io/badge/Edge_Functions-000000?style=for-the-badge&logo=deno&logoColor=white)

</div>

---

## 📸 Preview

<p align="center">
  <img src="docs/screenshots/chat-assistant.jpg" width="100%" alt="Home hero with the complaint assistant open"/>
  <br/><sub>Home page hero slider, with the confidential complaint assistant open</sub>
</p>

### 🌐 Public website

<table>
  <tr>
    <th width="33%">Home page</th>
    <th width="33%">Video library</th>
    <th width="33%">Article library</th>
  </tr>
  <tr>
    <td valign="top"><img src="docs/screenshots/home.jpg" alt="Home page"/></td>
    <td valign="top"><img src="docs/screenshots/videos.jpg" alt="Video library"/></td>
    <td valign="top"><img src="docs/screenshots/articles.jpg" alt="Article library"/></td>
  </tr>
  <tr>
    <td valign="top"><sub>Hero slider, latest videos, articles, most viewed, key figures, about us, FAQ</sub></td>
    <td valign="top"><sub>Search, sort and "load more"</sub></td>
    <td valign="top"><sub>Category tags and article cards</sub></td>
  </tr>
</table>

### 🔐 Admin dashboard

<p align="center">
  <img src="docs/screenshots/dashboard-overview.jpg" width="100%" alt="Dashboard overview"/>
  <br/><sub><b>Overview:</b> totals, a weekly complaints chart, latest videos and complaints, shortcuts</sub>
</p>

<table>
  <tr>
    <th width="50%">Video management</th>
    <th width="50%">Article management</th>
  </tr>
  <tr>
    <td valign="top"><img src="docs/screenshots/dashboard-videos.jpg" alt="Video management"/></td>
    <td valign="top"><img src="docs/screenshots/dashboard-articles.jpg" alt="Article management"/></td>
  </tr>
  <tr>
    <td valign="top"><sub>YouTube sync, filters (all / home page / most viewed), search, pagination</sub></td>
    <td valign="top"><sub>Search, category and cover filters, create, edit and delete</sub></td>
  </tr>
  <tr>
    <th>Complaints</th>
    <th>Settings</th>
  </tr>
  <tr>
    <td valign="top"><img src="docs/screenshots/dashboard-complaints.jpg" alt="Complaints"/></td>
    <td valign="top"><img src="docs/screenshots/dashboard-settings.jpg" alt="Settings"/></td>
  </tr>
  <tr>
    <td valign="top"><sub>Filter by status, mark done or reopen, view attachments</sub></td>
    <td valign="top"><sub>Change password, log out of all devices, activity log</sub></td>
  </tr>
</table>

## ✨ Features

### 🌐 Public website (Arabic, right-to-left)
- **Hero video slider** with autoplay and in-page YouTube playback; the admin chooses the slides
- **Latest videos, articles, most viewed and key figures** on the home page
- **Media library** with *Videos* and *Articles* tabs, debounced search, newest/oldest sort and "load more" pagination
- **Article and video modals** for reading and watching without leaving the page
- **FAQ** accordion managed from the dashboard
- **Confidential complaint assistant:** a step-by-step chat widget (name → e-mail → subject → details) with input validation and an optional file attachment
- **Scroll-reveal animations** and a fully responsive layout

### 🔐 Admin dashboard (protected by an auth guard)
- **Overview:** complaint stats (pending vs. done), recent videos and the latest article
- **Videos:** search, filters and sort; feature a video or place it in the hero slider; **one-click YouTube channel sync**
- **Articles:** create and edit with category, cover image and word count; choose which ones appear on the home page; filters and pagination
- **Complaints:** filter by status, mark done/pending, open attachments securely
- **Settings:** change password, log out of every device, and an **activity log** of admin actions
- **Password reset** by e-mail

### ⚙️ Backend (Supabase)
- PostgreSQL tables: `videos`, `articles`, `complaints`, `faqs`, `site_settings`, `admin_activity_log`
- Supabase Auth for the admin account and Storage for article covers (public) and complaint attachments (private, opened with time-limited signed links)
- **`youtube-sync` Edge Function (Deno):** reads the channel's public RSS feed on the server side, with no YouTube API key, and adds only new videos to the database

## 🏗️ Tech stack

| Layer | Technology |
|---|---|
| Frontend | Angular 19 (standalone components, signals, lazy-loaded routes), TypeScript |
| Styling | Tailwind CSS |
| Rendering | Angular SSR with client hydration (Express server) |
| Backend | Supabase: PostgreSQL, Auth, Storage, Edge Functions (Deno) |

## 🗂️ Project structure

```
src/app/
├── home/              # landing page: hero slider, videos, articles, stats, FAQ
├── media-library/     # /videos and /articles with search, sort, pagination
├── chatbot/           # confidential complaint assistant
├── article-modal/  video-modal/
├── header/  footer/
├── admin/
│   ├── login/
│   └── dashboard/     # overview · videos · articles · complaints · settings · reset password
├── guards/            # auth guard for /dashboard
├── services/          # Supabase, site settings, modals, toasts
└── models/
supabase/functions/youtube-sync/   # Edge Function
```

## 🚀 Run locally

```bash
git clone https://github.com/alaahmidi154/bilakinaa-platform.git
cd bilakinaa-platform
npm install
```

Create `src/app/environments/environment.ts` from the example file and add your Supabase project's URL and anon key:

```bash
cp src/app/environments/environment.example.ts src/app/environments/environment.ts
```

```bash
npm start          # http://localhost:4200
```

Deploy the Edge Function (requires the Supabase CLI):

```bash
supabase functions deploy youtube-sync
```

> `environment.ts` is git-ignored, so real keys are never committed.

## 🎯 What I practised

- Building a complete content platform: a public site plus a CMS-style admin dashboard
- Modern Angular: standalone components, signals, lazy loading, guards and SSR
- Right-to-left (Arabic) UI design with Tailwind CSS
- Supabase Auth, Storage and serverless Edge Functions
- UX details: debounced search, pagination, toasts, confirmation dialogs and form validation

## 👩‍💻 Author

**Alaa Hmidi** · [GitHub](https://github.com/alaahmidi154) · [LinkedIn](https://www.linkedin.com/in/alaa-hmidi/)
