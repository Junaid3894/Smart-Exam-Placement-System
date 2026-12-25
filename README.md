# PrepPulse — Smart Online Examination & Placement Preparation System

**MCA Major Project · MERN Stack (`MongoDB`, `Express.js`, `React.js`, `Node.js`)**  
Implemented strictly from **Software Requirements Specification (SRS) Version 1.3**.

---

## Key Features Implemented

### Core Release Modules
- **Authentication & RBAC (`FR-001`–`FR-012`, `BR-01`, `BR-02`):** Student registration, login, logout, password change, forgot/reset password flow, `bcryptjs` hashing, `JWT` auth, role-based access (`Admin`, `Teacher`, `Student`), and account activation/deactivation.
- **Student Dashboard (`FR-013`–`FR-023`):** KPI summary, weak & strong topics, upcoming exams, recent mock results, company packs, daily goal editor, and streak-at-risk banner.
- **Topic-wise Practice & Category Cards (`FR-024`–`FR-036`, `FR-166`–`FR-172`):** Aptitude (`Quantitative Aptitude`, `Logical Reasoning`, `Verbal Ability`) and Technical (`DSA`, `DBMS`, `AI`) cards with **Easy/Medium/Hard color-segmented SVG progress rings**, company tags, expandable topics, difficulty/company/PYQ filters, bookmarks, and issue reporting.
- **Previous-Year Question Bank (`FR-037`–`FR-044`):** Filterable by company, topic, difficulty, and year, plus Admin/Teacher bulk JSON import.
- **Company-wise Preparation (`FR-045`–`FR-054`):** Curated packs & exam patterns for **TCS, Infosys, Wipro, Cognizant, Accenture, Capgemini, and Tech Mahindra**, Free/Premium entitlement checks (`BR-11`), and per-company weak-topic highlights.
- **Mock Test Module (`FR-055`–`FR-068`):** Multi-section timed mock tests, server-enforced attempt limits (`BR-06`), mark-for-review palette, negative marking (`BR-10`), autosave, and full attempt history.
- **Online Examination Engine (`FR-069`–`FR-085`, `BR-04`–`BR-09`):** Teacher scheduling, availability windows, **server-controlled timer (`startedAt` / `expiresAt`)**, periodic autosave, refresh recovery (`TC-020`), tab-switch deterrent counter, atomic anti-duplicate submission (`TC-012`), immutable question snapshots (`BR-09`), and protected answer keys (`TC-015`).
- **Results & Downloadable Reports (`FR-095`–`FR-106`):** Automatic MCQ evaluation, section/topic breakdown, Pass/Fail status, answer review with explanations, teacher result publication approval, **CSV export**, and print-ready PDF report.
- **Coding Practice Lab (`FR-086`–`FR-094`):** 6 seeded placement coding problems (`Two Sum`, `Valid Parentheses`, `Palindrome Number`, `Maximum Subarray`, `Binary Search`, `Longest Common Prefix`), language selector (`JavaScript` runs in an **isolated child-process VM sandbox** with stripped globals and strict timeout; `Python/C++/Java` hook into optional `CODE_EXECUTION_URL`), visible + hidden test-case grading, and submission history.
- **Notifications Bell (`Extras / Notification`):** Unread badge and mark-all-read dropdown in the top navigation bar.
- **Performance Analytics (`FR-107`–`FR-115`):** Interactive `Recharts` visualizations (category accuracy bar chart, correct/incorrect donut, daily activity trend, mock comparison) + rule-based topic recommendations.

### Second Release Modules
- **Daily Streak System & Practice Dashboard Card (`FR-149`–`FR-165`, `BR-16`–`BR-20`):** IST midnight-to-midnight server-side day calculation, distinct question deduplication (`TC-025`), daily goal changes taking effect next day (`BR-20`), 7/30/100-day milestones, **Sunday–Saturday weekly chart**, **full-year heatmap** (green practiced / yellow daily goal done), and zeroed guest prompt.
- **Jobs & Internships (`FR-116`–`FR-123`, `BR-13`):** Admin CRUD, automatic filtering of expired listings, bookmarking/saving jobs, and external apply links.
- **Rewards & Gamification (`FR-124`–`FR-129`, `BR-12`):** Idempotent server-verified reward points (`referenceKey` prevents duplicate claims), transaction history, and student leaderboard.
- **Subscriptions & Demo Payment Verification (`FR-130`–`FR-138`, `TC-019`):** Free & Premium plans, sandbox webhook verification before activating premium access, transaction history, and entitlement enforcement.
- **Admin Console & Teacher Studio (`FR-139`–`FR-148`, `NFR-014`):** Full management of users, categories, questions, reported-question queue, mock tests, scheduled exams, jobs, results, and system audit logs.

---

## Project Structure

```text
Final Major Project MCA/
├── package.json                  # Root helper scripts
├── server/                       # Node.js + Express.js + Mongoose REST API
│   ├── .env.example
│   ├── src/
│   │   ├── config/               # env.js, db.js
│   │   ├── middleware/           # auth.js (JWT + RBAC), validate.js (Zod), errorHandler.js
│   │   ├── models/               # 14+ Mongoose schemas (Section 8)
│   │   ├── routes/               # Complete REST APIs (Section 11)
│   │   ├── services/             # streakService, evaluationService, rewardService, subscriptionService, auditService
│   │   ├── seed/                 # questionsData.js + idempotent seed.js
│   │   ├── utils/                # istTime.js, errors.js
│   │   ├── app.js
│   │   └── server.js
│   └── tests/                    # Automated Node unit tests (IST streaks, BR-17..BR-20)
└── client/                       # React 18 + Vite + React Router + Recharts
    ├── index.html
    ├── vite.config.js
    └── src/
        ├── api/client.js
        ├── context/AuthContext.jsx
        ├── components/           # Navbar, Layout, ProtectedRoute, Toast, PracticeCategoryCard, PracticeDashboardCard
        ├── pages/                # 17 complete screens covering Section 6.1
        └── styles/index.css
```

---

## Getting Started

### Prerequisites
- **Node.js** v18+ (tested with Node v26)
- **MongoDB** (either local `mongod` on `127.0.0.1:27017` OR a free **MongoDB Atlas** cluster URI)

### 1. Configure Environment
Copy `server/.env.example` to `server/.env` and set your `MONGODB_URI` and a strong `JWT_SECRET`:

```powershell
Copy-Item server\.env.example server\.env
```

### 2. Install Dependencies
```powershell
npm run install:all
```

### 3. Seed Sample Data
Populates demo users, all 6 categories & topics, 7 companies, 45+ accurate MCQs, preparation packs, 4 mock tests, 3 exams (live/upcoming/closed), 5 jobs (including 1 expired), subscription plans, and streak heatmap history:

```powershell
npm run seed
```

### 4. Run Backend & Frontend (two terminals)
```powershell
# Terminal 1 — Express API (http://localhost:5000)
npm run dev:server

# Terminal 2 — React Vite App (http://localhost:5173)
npm run dev:client
```

### 5. Run Tests & Production Build
```powershell
npm test        # Runs backend unit tests
npm run build   # Builds client/dist
```

---

## Demo Accounts (after `npm run seed`)

| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@preppulse.edu` | `Admin@123` |
| **Teacher** | `teacher@preppulse.edu` | `Teacher@123` |
| **Student** | `student@preppulse.edu` | `Student@123` |

---

## Security & Business Rules Highlights
- Passwords hashed with `bcryptjs`; protected endpoints require Bearer `JWT`.
- `correctAnswer` is marked `select: false` in `Question` and `ExamAttempt.questionSnapshot` — never leaked to student APIs during active practice or exams (`BR-04`, `TC-015`).
- Exam timers and availability windows are strictly enforced server-side (`BR-05`, `BR-07`).
- Atomic `findOneAndUpdate` on `status: 'InProgress'` guarantees duplicate submissions are rejected (`BR-08`, `TC-012`).
- `ExamAttempt.questionSnapshot` preserves immutable question text, options, marks, and answer keys (`BR-09`).
- Streak dates run midnight-to-midnight **IST (`UTC+05:30`)** using server time (`BR-17`), and daily goal edits apply starting the next calendar day (`BR-20`).
- `helmet`, `cors`, `express-rate-limit`, and `zod` input validation protect every route.
