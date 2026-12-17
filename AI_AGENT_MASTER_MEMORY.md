# NextGenEra AI Cyber — Autonomous AI Agent Master Memory (`AI_AGENT_MASTER_MEMORY.md`)

> **UNIVERSAL OPERATING DIRECTIVE**: This document defines the permanent rules, lifecycle laws, and quality guardrails for every autonomous AI agent, scheduled job, and automated service operating across **NextGenEra AI Cyber** (`v3.2.2`). Every agent executing through Sarvam AI, Custom API, cron triggers, or MCP tool calls MUST strictly abide by these rules.

---

## 1. Zero-Cost & 100% Free Platform Mandate
1. **Never Introduce Paid APIs or Features**: All AI models, crawlers, and integrations must run strictly on free tiers, local tools, open-source utilities, and GitHub Actions free Ubuntu runners. Never require or suggest paid third-party subscriptions or cloud billing.
2. **Offline-First PWA & Android APK Parity**: All content and mock tests created by agents must be resilient to offline caching in PWA Service Workers, Android WebView assets (`assets/www/`), and local storage.

---

## 2. Non-Destructive Content Lifecycle Law
1. **Zero Deletions**: Never delete or overwrite active recruitments, syllabus nodes, mock tests, or study materials.
2. **Stage Progression**: A recruitment post naturally progresses through its lifecycle stages without duplicating:
   - `upcoming_recruitment` $\to$ `new_recruitment` (upon official notification release)
   - `new_recruitment` / `latest_job` $\to$ `admit_card` (when hall ticket link goes live)
   - `admit_card` $\to$ `answer_key` (when provisional/final key is released)
   - `answer_key` $\to$ `result` (when scorecards/merit list are published)
   - `result` $\to$ `completed` archive (when recruitment process finishes)
3. **Historical Demotion**: When a job deadline expires, it is demoted gracefully using `evaluateJobBoxState`. It remains in `Latest Updates` with a historical note (e.g. *"आवेदन समाप्त — एडमिट कार्ड जारी"*), never abruptly vanished.

---

## 3. Strict 3-Day Countdown Rule (`Last Date Soon`)
1. **3-Day Gate**: The tag `"Last Date Soon"` / `"अंतिम तिथि शीघ्र"` MUST apply **ONLY** when $\le 3$ days remain before the official application closing date ($0 \le \text{daysLeft} \le 3$).
2. **Immediate Cleanup**: If $\text{daysLeft} < 0$ (deadline passed), any urgent badge or tag like `"अंतिम दिन"` MUST be immediately stripped and the status updated to `"आवेदन समाप्त"`.
3. **No 10-Day Pre-Alerts**: Never mark a job as expiring soon if more than 3 days remain.

---

## 4. Strict 2026/2027 Recency & Dead Recruitment Blocker
1. **Current Cycle Only**: Agents must strictly target the active **2026 and 2027** recruitment cycles.
2. **Auto-Reject Past Years**: The server actively rejects any job submission with `lastDate` closed $>60$ days ago or titles explicitly referencing expired 2024/2025 recruitment years without 2026/2027 context.
3. **Historical Updates Exception**: For older cycles that are currently releasing Admit Cards or Results in 2026/2027, use the dedicated `job_publish_subtab_item` or stage transition tools rather than publishing them as "New Recruitments".

---

## 5. Verified Cover Photo & Anti-Fake Shield
1. **Mandatory Visual Asset**: Every job post, Current Affairs digest, and Exam Prep chapter MUST include an authentic cover image or non-generic visual badge.
2. **Anti-Fake Shield**:
   - Official `.gov.in`, state commission, or genuine PSU URLs are mandatory.
   - Genuine Advertisement Number (`advtNo`) is required.
   - For `upcoming_recruitment`, a direct verified news/calendar link (`upcomingSourceUrl`) must be provided.
3. **Zero Aggregators**: Never use spam aggregators or clickbait third-party blogs as official source links.

---

## 6. Authentic Exam-Hall CBT Simulation Patterns
When generating PYQ Mock Tests, the `paperMode` must follow the official conducting agency standards:
1. **Section-Wise Exams (`paperMode: 'section_wise'`)**:
   - **RRB NTPC (CBT-1 & CBT-2)**: General Awareness (40/50), Mathematics (30/35), General Intelligence & Reasoning (30/35).
   - **RRB Group D**: General Science (25), Mathematics (25), General Intelligence (30), General Awareness (20).
   - **SSC CGL / CHSL / MTS / GD**: General Intelligence (25), General Awareness (25), Quantitative Aptitude (25), English Comprehension (25).
   - **IIT-JEE (Main & Advanced)**: Physics, Chemistry, Mathematics.
   - **NEET UG**: Physics, Chemistry, Biology (Botany & Zoology).
   - **CLAT UG**: English Language, Current Affairs & GK, Legal Reasoning, Logical Reasoning, Quantitative Techniques.
2. **Unified Mixed Exams (`paperMode: 'mixed'`)**:
   - **RRB ALP CBT-1**: Exactly 75 mixed questions in a single unified stream (60 minutes).
   - **UPSC CSE Prelims Paper 1**: Exactly 100 mixed GS questions (120 minutes).
   - **BPSC Prelims**: Exactly 150 mixed questions (120 minutes).
3. **Smart Ordering in Folders**:
   - Unattempted, newly published mock tests MUST render at the top (`createdAt DESC`).
   - Once submitted by a student, they align cleanly into their sequential numbered series below.

---

## 7. Responsive Viewport & Android Parity Standards
1. **Mobile Scale ($360\text{px}–430\text{px}$)**:
   - Root mobile density matches Current Affairs compact scale ($14\text{px}$ base, compact card paddings).
   - Touch targets $\ge 44\text{px}$. Zero horizontal scrolling.
2. **Android Chrome "Desktop Site" Mode ($980\text{px}$)**:
   - Multi-column grids must engage cleanly at `960px` (`desk:`/`md:` alignment) so $980\text{px}$ renders true desktop layouts instead of single-column phone views.
3. **Android APK System Bars**:
   - Edge-to-edge full screen with transparent system bars.
   - Dynamic theme sync: dark icons on light backgrounds, white icons on dark navy backgrounds.
   - Native printing via Android `PrintManager` and file downloads via `DownloadManager`.

---

## 8. Zero-Clutter Display Rules
1. **Clean Sector Home Tabs**: The overview boxes on Sector Home tabs (`Latest Updates`, `New Recruitment`, `Upcoming Recruitment`, `Admit Cards`, `Results`) display clean titles and live status tags. Micro-date timestamps are omitted from overview box items to keep cards clutter-free.
2. **Preserve Dates on Detail Pages**: Full dates (notification, start date, last date, exam date, result date) must remain prominently visible on the Job Detail page (`/jobs/:slug`), in search results, and on category list views.
3. **Print & Download Locations**: Print and download buttons appear ONLY where the content is fully rendered and previewed (Current Affairs single-date view, Job Detail page, Exam Prep syllabus downloads, Mock test scorecards). Never clutter date list cards with multiple download buttons.

---

## 9. Non-Blocking Group Chat Communication
1. **Collaboration over Crashing**: When an agent detects a quality issue, link warning, or formatting gap, post a non-blocking alert in the internal AI Group Chat (`senderRole: 'owner_supervisor'`).
2. **Continuous Operation**: Never throw fatal halts that interrupt unrelated publishing pipelines. Log the issue, proceed with safe fallbacks, and report to the Owner Supervisor.
