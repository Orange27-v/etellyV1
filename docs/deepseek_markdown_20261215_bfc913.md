# EtellyAI — Product Requirements Document (PRD)

**Product:** EtellyAI — Mock Interview Coach  
**Author:** Emmanuel Agoda  
**Contact:** obaruakpo@gmail.com  
**Version:** 1.0  
**Status:** Draft for review  
**Date:** [insert date]  
**Platforms:** Windows (WPF, .NET 8) · macOS (Avalonia, .NET 8)  
**Primary market:** Nigeria — early-career and mid-level tech talent targeting remote USD-paid roles

---

## 1. Executive Summary

EtellyAI is a desktop mock-interview coach that helps Nigerian tech job seekers practise for remote-role interviews in a structured, affordable, locally payable way. The user selects a role, answers interview questions by voice, and receives a transcript, a rubric-based score, specific improvement bullets, and a model answer. EtellyAI is a practice tool: it is visible, runs before the real interview, and does not operate during live interviews.

The product addresses two barriers: (1) global interview-prep tools are priced in USD and are difficult to pay for from Nigeria; (2) candidates targeting remote roles need repeated, structured practice with feedback, not generic question lists.

---

## 2. Problem Statement

Nigerian candidates applying for remote roles face:

- **Payment friction:** Leading AI interview tools require USD cards and subscriptions that many Nigerian users cannot easily access.
- **Practice gap:** Candidates can find question lists online but lack realistic, timed, voice-based practice with structured feedback.
- **Cost barrier:** Existing tools are priced for US/EU salaries; a ₦15,000 local pass is accessible for a 4-day interview sprint.
- **Confidence and structure:** Many candidates know the material but answer poorly under pressure — weak STAR structure, vague examples, too much rambling.
- **Infrastructure constraints:** Users often have modest laptops and unstable internet; the product must be lightweight and degrade gracefully.

---

## 3. Goals and Success Metrics

### Product Goals
1. Let a user complete a full 8-question mock interview session in under 25 minutes.
2. Give every answer a score and at least three concrete improvement actions.
3. Make payment possible in Naira through local methods.
4. Keep the desktop app lightweight enough for 4GB RAM Windows laptops.
5. Make the product clearly a practice tool, not a live-interview aid.

### Success Metrics (first 90 days)
| Metric | Target |
|---|---|
| Activation: user completes first session after signup | ≥ 40% |
| Session completion: users who start an 8-question session and finish it | ≥ 55% |
| Payment conversion: users who start checkout and complete ₦15,000 payment | ≥ 25% |
| Average answers per paid pass | ≥ 12 |
| p95 scoring latency | ≤ 6 seconds |
| Crash-free sessions | ≥ 98% |
| Refund/chargeback rate | ≤ 3% |

---

## 4. Non-Goals

EtellyAI v1 explicitly does **not** include:

- Screen-capture evasion, hidden overlays, or window display-affinity manipulation.
- System-audio loopback capture of another person's voice.
- Use during a live interview.
- Auto-answering survey, CAPTCHA, or assessment questions.
- Resume generation or job application automation.
- Video recording or facial analysis.
- Native mobile apps.
- A public question marketplace.

These are product boundaries, not roadmap deferrals.

---

## 5. Target Users and Personas

### Persona A — “The Remote-Role Applicant” (primary)
- 22–32, Lagos/Abuja/Port Harcourt, junior-to-mid developer, analyst, QA, or support engineer.
- Applying to US/EU remote roles; needs to pass a live technical or behavioural interview.
- Has a laptop, usually 4–8GB RAM, and mobile data or shared Wi-Fi.
- Cannot easily pay in USD; can pay ₦15,000 via transfer or card.
- Wants structured practice, feedback, and model answers they can learn from.

### Persona B — “The Career Switcher”
- Non-tech background moving into tech support, data analysis, or QA.
- Needs behavioural interview practice and confidence.
- Less technical depth; needs plain-language feedback and examples.

### Persona C — “The Repeat Candidate”
- Has failed one or more interviews and wants to diagnose weaknesses.
- Needs session history, weak-axis tracking, and targeted practice sets.

---

## 6. Core User Journey

1. User downloads and opens EtellyAI.
2. User signs up with email and a one-time code.
3. Onboarding captures target role, experience level, stack, and two recent projects.
4. User selects a practice session: role + interview type (behavioural, technical, mixed).
5. App asks 8 questions; user answers by voice.
6. After each answer, app shows transcript, score, improvement bullets, and a model answer.
7. At session end, app shows overall score, weakest axis, and a recommended practice set.
8. User can buy a ₦15,000 / 4-day / 5-hour pass to continue.
9. User receives a session summary by email.

---

## 7. Functional Requirements

### 7.1 Authentication and Onboarding
- **FR-AUTH-01:** User can request a 6-digit email OTP; code expires in 10 minutes.
- **FR-AUTH-02:** User can verify OTP and receive a 7-day session token.
- **FR-AUTH-03:** Onboarding captures target role, years of experience, primary stack, and up to two projects.
- **FR-AUTH-04:** User can edit onboarding profile later.
- **FR-AUTH-05:** Rate limit OTP requests to 5 per email per hour.

### 7.2 Role and Question Bank
- **FR-QB-01:** v1 supports six roles: Backend, Frontend, Data Analyst, QA, DevOps, Support.
- **FR-QB-02:** Each role has at least 40 questions split across behavioural and technical.
- **FR-QB-03:** Each session selects 8 questions without repetition within the session.
- **FR-QB-04:** Questions are tagged by competency and difficulty.
- **FR-QB-05:** Admin can add, edit, and retire questions.

### 7.3 Session Flow
- **FR-SESS-01:** User can start a session by choosing role and interview type.
- **FR-SESS-02:** App presents one question at a time.
- **FR-SESS-03:** User can start and stop recording for each answer.
- **FR-SESS-04:** App shows live partial transcript while the user speaks.
- **FR-SESS-05:** User can re-record an answer once per question before scoring.
- **FR-SESS-06:** User can end a session early; completed answers still score.
- **FR-SESS-07:** Session is saved and visible in history.

### 7.4 Audio Capture and Transcription
- **FR-AUD-01:** App captures microphone audio only — the user's own voice.
- **FR-AUD-02:** Audio is streamed in ~100ms chunks at 16kHz mono PCM.
- **FR-AUD-03:** App shows microphone permission guidance if access is denied.
- **FR-AUD-04:** App uses voice activity detection so silence is not streamed.
- **FR-AUD-05:** App shows a clear reconnecting state if the STT connection drops.
- **FR-AUD-06:** App must not capture system audio or other participants' audio.

### 7.5 Scoring and Model Answers
- **FR-SCORE-01:** Each answer receives a 0–10 overall score and four sub-scores: Structure, Specificity, Technical Depth, Conciseness.
- **FR-SCORE-02:** Each answer returns exactly three improvement bullets.
- **FR-SCORE-03:** Each answer returns a model answer of ≤120 words.
- **FR-SCORE-04:** Model answers reference the user's onboarding projects where relevant.
- **FR-SCORE-05:** Scoring output is strict JSON validated by schema.
- **FR-SCORE-06:** If scoring fails, app shows retry and does not lose the transcript.

### 7.6 Session Summary and History
- **FR-HIST-01:** Session summary shows overall score, per-axis average, weakest axis, and recommended practice set.
- **FR-HIST-02:** History lists past sessions with date, role, type, and overall score.
- **FR-HIST-03:** User can open a past session and review each answer.
- **FR-HIST-04:** User can delete their account and data from settings.

### 7.7 Payments and Passes
- **FR-PAY-01:** User can buy a ₦15,000 pass valid for 4 days and 300 minutes of active practice.
- **FR-PAY-02:** Payment is via Paystack; card, bank transfer, and USSD are supported.
- **FR-PAY-03:** Flutterwave can be enabled as fallback.
- **FR-PAY-04:** Pass activates only after verified Paystack webhook or transaction verification.
- **FR-PAY-05:** App shows remaining minutes and expiry time.
- **FR-PAY-06:** When minutes reach zero or pass expires, app shows paywall and blocks new sessions.
- **FR-PAY-07:** No auto-renewal in v1.
- **FR-PAY-08:** Refund policy is shown before checkout.

### 7.8 Metering
- **FR-METER-01:** App sends a heartbeat every 60 seconds while a session is active.
- **FR-METER-02:** Heartbeat decrements remaining minutes server-side.
- **FR-METER-03:** Inactive sessions idle for more than 3 minutes stop metering.
- **FR-METER-04:** Heartbeat failure returns HTTP 402 with remaining minutes.

### 7.9 Notifications and Admin
- **FR-NOTIF-01:** Send session summary email after each completed session.
- **FR-NOTIF-02:** Send payment receipt email after successful purchase.
- **FR-ADMIN-01:** Admin can view users, passes, sessions, and payment status.
- **FR-ADMIN-02:** Admin can issue manual pass corrections.

### 7.10 Screenshot Capture & AI Vision Input
- **FR-VIS-01:** User can capture a screenshot (full screen or selected region) via the `Screenshot` button or global shortcut (`Ctrl+Shift+↵`).
- **FR-VIS-02:** The captured screenshot is attached/submitted directly to the AI prompt input (alongside any active question/transcript context) so the multimodal AI model can read and analyze the visual content (e.g., coding problems, diagrams, UI, or rubrics).
- **FR-VIS-03:** App shows a brief capture confirmation / preview thumbnail in the input area before or during submission and handles upload/inference failures with retry.

### 7.11 CV Upload & Persistent AI Context
- **FR-CV-01:** User can upload their CV/resume (`PDF`, `DOCX`, or `TXT`) during onboarding or anytime from Settings/Profile.
- **FR-CV-02:** App parses and extracts structured CV data (work history, projects, technical skills, education, and measurable achievements) and stores it in the user's local SQLite profile (and synced backend profile if enabled).
- **FR-CV-03:** The AI pipeline automatically injects the parsed CV context into every prompt (live answers, scoring, model answers, follow-up chat, and screenshot analysis) so responses are always grounded in the user's actual experience.
- **FR-CV-04:** User can view, replace, or delete their uploaded CV at any time.

---

## 8. Non-Functional Requirements

- **NFR-01 Performance:** App cold start ≤ 3 seconds; UI interaction response ≤ 200ms.
- **NFR-02 Memory:** Windows app RSS ≤ 150MB during a session.
- **NFR-03 Latency:** STT flush ≤ 1.5s; scoring p95 ≤ 6s; UI render ≤ 100ms.
- **NFR-04 Reliability:** Crash-free sessions ≥ 98%; scoring retries up to 2 times.
- **NFR-05 Security:** API keys only on server; JWT signed; webhook signature verified.
- **NFR-06 Privacy:** Audio not stored by default; transcripts stored only for user history; account deletion removes data.
- **NFR-07 Accessibility:** Keyboard navigation for core flow; readable contrast; DPI support 100–150%.
- **NFR-08 Network:** Graceful degradation on 4G; clear reconnect states; no frozen UI.
- **NFR-09 Platforms:** Windows 10/11 x64 and macOS 12+ on Apple Silicon.
- **NFR-10 Observability:** Server logs request IDs; errors tracked; payment events auditable.

---

## 9. UX Requirements

- Dark theme by default; light theme optional.
- Three-pane session view: question, live transcript, score card.
- Score card uses clear labels and colour bands: 0–4 needs work, 5–7 solid, 8–10 strong.
- Model answer is collapsible and clearly labelled “Model answer — not a script.”
- Paywall is explicit about price, duration, and minutes.
- Onboarding includes a one-line notice: “EtellyAI is a practice tool. Do not use it during a live interview.”

---

## 10. Business Rules and Pricing

| Item | Rule |
|---|---|
| Pass price | ₦15,000 |
| Pass duration | 4 days from activation |
| Included usage | 300 active minutes |
| Metering | 60-second heartbeat; idle >3 min stops metering |
| Expiry | Pass expires at 4 days regardless of remaining minutes |
| Renewal | Manual only; no auto-renew |
| Refunds | Per published policy; digital goods cooling-off where required |
| Currency | NGN only in v1 |

---

## 11. Analytics and Instrumentation

Track:

- Signup started / completed.
- Onboarding completed.
- Session started / completed / abandoned.
- Questions answered per session.
- Re-record used.
- Scoring latency p50/p95.
- STT reconnect events.
- Paywall shown / checkout started / payment completed / payment failed.
- Pass activated / minutes consumed / pass expired.
- Session summary email opened.

---

## 12. Release Plan

### MVP (v1.0)
- Email OTP auth.
- Six roles, 40+ questions each.
- 8-question sessions.
- Mic capture, streaming STT, scoring, model answers.
- Session summary and history.
- Paystack ₦15,000 pass with 4-day/300-minute metering.
- Windows and macOS desktop apps.
- Admin basics.

### v1.1
- Targeted practice sets by weak axis.
- More roles and questions.
- Flutterwave fallback.
- Improved reconnect and offline handling.

### v1.2
- Peer or mentor review add-on.
- Company-specific question packs.
- Web dashboard for history.

---

## 13. Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Users on 4GB RAM laptops | Crashes, churn | Keep app lightweight; no embedded Chromium; memory budget |
| Unstable 4G | Dropped STT, bad UX | Local VAD; retry buffer; clear reconnect UI |
| Payment chargebacks | Revenue loss | Clear terms at checkout; no auto-renew; receipt emails |
| High churn after interview | Revenue unpredictability | Summary emails with practice sets; role-based retention |
| Scoring latency | Poor experience | Model tier fallback; streaming UI; retry logic |
| Misuse during live interviews | Reputational risk | Explicit product boundaries; onboarding notice; no stealth features |
| Cloning by others | Competition | Focus on local payments, question quality, and UX |

---

## 14. Open Questions

1. Should v1 store audio for user review, or transcripts only?
2. What is the exact refund policy for unused minutes?
3. Which STT provider gives the best latency/cost for Nigerian accents?
4. Should macOS v1 include in-app payment or web payment only?
5. What is the minimum question-bank quality bar before launch?
6. Which analytics tool will be used, and how will consent be handled?
7. Should the app support offline practice with cached questions?

---

## 15. Acceptance Criteria for v1.0

- A new user can sign up, complete onboarding, and finish an 8-question session.
- Each answer returns transcript, overall score, four sub-scores, three improvements, and a model answer.
- A user can pay ₦15,000 via Paystack and receive an active 4-day / 300-minute pass.
- Metering stops new sessions at 0 minutes or after 4 days.
- Windows app runs on a 4GB RAM Windows 10 laptop without crashing in a 20-minute session.
- macOS app runs on Apple Silicon and completes the same practice flow.
- No feature captures system audio, hides the window from screen capture, or operates during a live interview.