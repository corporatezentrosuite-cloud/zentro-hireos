# Zentro HireOS — AI Interview Upgrade Plan (15% → 85-90%)

## Research Sources
- Eightfold AI Interviewer (2025 Top HR Product of the Year)
- FabricHQ AI Interview Platform
- HireVue (70M+ video interviews, Fortune 500)
- CodeSignal AI Interviewer
- Dobr.AI Anti-Cheating Solutions
- Adaface Proctoring System
- Industry research papers & Reddit feedback

---

## PART A: WHERE WE ARE NOW (15%)

### Current Capabilities
| Feature | Status |
|---------|--------|
| Basic Q&A loop (6 questions) | ✅ |
| Single follow-up per question | ✅ |
| Browser TTS fallback | ✅ (buggy) |
| ElevenLabs TTS | ✅ |
| Deepgram STT | ✅ |
| Basic repeat detection | ✅ |
| Post-interview evaluation | ✅ |
| Video/webcam | ❌ |
| Proctoring | ❌ |
| Adaptive questioning | ❌ |
| Context-aware conversation | ❌ |
| Real-time scoring | ❌ |
| Cheating detection | ❌ |
| Multi-language | ❌ |

### Critical Gaps vs. Competitors
1. **No video** — All top platforms are video-first
2. **Dumb conversation** — Our AI doesn't remember context, doesn't probe, doesn't adapt
3. **No proctoring** — Zero integrity measures
4. **Shallow evaluation** — Single LLM call for follow-up decision, no rubric
5. **No fraud detection** — Tab switching, copy-paste, AI assistance all undetected
6. **Poor candidate experience** — No warmth, no flexibility, robotic transitions

---

## PART B: WHAT TOP PLATFORMS DO (85-90% TARGET)

### B1. Conversational Intelligence (Fabric, Eightfold, CodeSignal)

**What they do:**
- **Context-aware follow-ups**: AI remembers ALL previous answers and references them
- **Adaptive depth**: If answer is vague → probe deeper; if detailed → move on
- **Cross-question linking**: "Earlier you mentioned React — how does that relate to..."
- **STAR method detection**: Detects if behavioral answers have Situation/Task/Action/Result
- **Clarification handling**: Gracefully handles "repeat", "rephrase", "I don't understand"
- **Candidate questions**: Can answer questions about the role, company, benefits
- **Natural transitions**: Acknowledges answers genuinely, not generically
- **Rubric-bound scoring**: Every question scored against specific competency criteria in real-time
- **Guardrails**: AI cannot go off-topic, hallucinate, or ask inappropriate questions

**What we need to build:**
1. Full conversation history in LLM context window (not just current Q)
2. Per-question rubric with scoring dimensions
3. STAR detection for behavioral questions
4. Adaptive difficulty (easy → medium → hard based on performance)
5. Cross-referencing previous answers in follow-ups
6. Candidate Q&A capability (answer role/company questions)
7. System prompt engineering with persona, guardrails, and rubric

### B2. Video Interview with Proctoring (HireVue, Eightfold, Adaface)

**What they do:**
- **Mandatory webcam**: Camera must be on throughout
- **Face detection**: Continuous monitoring — flags if face disappears, multiple faces, or face changes
- **Tab switch detection**: `visibilitychange` API — logs every tab switch with timestamp
- **Fullscreen enforcement**: Must stay in fullscreen mode; exits are logged
- **Copy-paste prevention**: Clipboard events blocked
- **Periodic snapshots**: Random webcam captures stored for review
- **Browser focus tracking**: Detects window blur/focus events
- **Session recording**: Full video + audio recording of the interview
- **Identity verification**: Photo capture at start, compared throughout
- **Suspicion scoring**: Aggregate score from all signals (0-100 risk score)

**What we need to build:**
1. Webcam video feed (MediaStream API)
2. Face detection (MediaPipe or face-api.js — runs in browser, no server needed)
3. Tab/window switch detection (Page Visibility API)
4. Fullscreen enforcement (Fullscreen API)
5. Clipboard blocking (clipboard event listeners)
6. Periodic webcam snapshots (Canvas API)
7. Proctoring event log (stored in DB)
8. Suspicion score calculation
9. Right-click/DevTools prevention
10. Session video recording (MediaRecorder API)

### B3. Anti-Cheating Measures (Dobr.AI, Adaface, HireVue)

**8 Cheating Vectors to Address:**
1. **AI/LLM Assistance** → Detect rapid, perfect answers + typing pattern analysis
2. **Tab Switching** → Page Visibility API + fullscreen enforcement
3. **Collusion** → Face count detection, audio monitoring for multiple voices
4. **Impersonation** → Face verification at start vs throughout
5. **Secondary Devices** → Can't fully prevent, but face tracking catches eye movement
6. **Copy-Paste** → Block clipboard events
7. **Leaked Questions** → Question randomization from large pool
8. **Screen Sharing** → Detect via browser APIs where possible

**What we need to build:**
1. Proctoring disclosure agreement (pre-interview consent)
2. Face presence monitoring (MediaPipe)
3. Multi-face detection
4. Tab switch counter + timestamps
5. Fullscreen exit counter
6. Clipboard event blocking
7. Right-click/context menu blocking
8. Question pool randomization (already have)
9. Suspicion score aggregation
10. Proctoring report for recruiters

### B4. Evaluation Quality (CodeSignal, Fabric)

**What they do:**
- **Per-question rubric scoring**: Each question has defined competency criteria
- **Real-time scoring**: Score calculated as interview progresses
- **Multi-dimensional**: Technical depth, communication, problem-solving, cultural fit
- **Transparent rationale**: Every score has an explanation
- **Calibration**: AI scoring aligned with human reviewer expectations
- **Adverse impact analysis**: Ensures no demographic bias in scoring

**What we need to build:**
1. Structured rubric per question category
2. Real-time per-answer scoring (not just end-of-interview)
3. Detailed rationale for each score
4. Confidence intervals
5. Comparison against role requirements

---

## PART C: IMPLEMENTATION PLAN (Prioritized)

### Phase 5.1: Video Interview Foundation (HIGH PRIORITY)
**Convert voice-only → video interview**

| Task | Effort | Impact |
|------|--------|--------|
| Add webcam video feed to interview room | Medium | Critical |
| Display candidate video in UI | Low | Critical |
| Record video stream (MediaRecorder) | Medium | High |
| Store video recording reference in DB | Low | Medium |
| Update InterviewPage for video requirements | Low | High |

### Phase 5.2: Proctoring Engine (HIGH PRIORITY)
**Browser-based integrity monitoring**

| Task | Effort | Impact |
|------|--------|--------|
| Face detection with MediaPipe (in-browser) | High | Critical |
| Tab switch detection (visibilitychange) | Low | Critical |
| Fullscreen enforcement (Fullscreen API) | Low | High |
| Clipboard blocking (copy/paste/cut) | Low | High |
| Right-click/DevTools prevention | Low | Medium |
| Periodic webcam snapshots | Medium | High |
| Face presence monitoring (face disappeared) | Medium | Critical |
| Multi-face detection | Medium | High |
| Proctoring event log (DB table) | Low | High |
| Pre-interview consent/disclosure | Low | Medium |
| Suspicion score calculation | Medium | High |
| Proctoring report UI for recruiters | Medium | High |

### Phase 5.3: Conversational Intelligence Upgrade (HIGH PRIORITY)
**Make the AI interviewer actually smart**

| Task | Effort | Impact |
|------|--------|--------|
| Full conversation context in LLM calls | Medium | Critical |
| Rich system prompt with persona + guardrails | Medium | Critical |
| Per-question rubric-based evaluation | Medium | High |
| STAR method detection for behavioral Qs | Medium | High |
| Adaptive follow-up depth (not just 1) | Medium | High |
| Cross-question referencing | Medium | High |
| Candidate Q&A capability | Medium | Medium |
| Natural, warm transitions | Low | High |
| Handle edge cases (silence, confusion, off-topic) | Medium | High |
| Real-time per-answer scoring | Medium | High |

### Phase 5.4: Enhanced Evaluation (MEDIUM PRIORITY)

| Task | Effort | Impact |
|------|--------|--------|
| Structured rubric per category | Medium | High |
| Per-answer score + rationale | Medium | High |
| Proctoring data in evaluation report | Low | High |
| Confidence intervals | Low | Medium |
| Video playback in recruiter review | Medium | High |

---

## PART D: TECHNICAL ARCHITECTURE

### D1. Video + Proctoring Stack
```
┌─────────────────────────────────────────────┐
│              Browser (Client)                │
│                                              │
│  ┌──────────┐  ┌──────────┐  ┌───────────┐  │
│  │ Webcam   │  │ MediaPipe│  │ Proctoring│  │
│  │ Stream   │→ │ Face Det │→ │ Monitor   │  │
│  └──────────┘  └──────────┘  └───────────┘  │
│       │              │             │         │
│       ▼              ▼             ▼         │
│  ┌──────────┐  ┌──────────┐  ┌───────────┐  │
│  │ Video    │  │ Face     │  │ Event Log │  │
│  │ Display  │  │ Alerts   │  │ (local)   │  │
│  └──────────┘  └──────────┘  └───────────┘  │
│       │                           │         │
│       ▼                           ▼         │
│  ┌──────────┐              ┌───────────┐    │
│  │ Media    │              │ Supabase  │    │
│  │ Recorder │              │ Upload    │    │
│  └──────────┘              └───────────┘    │
└─────────────────────────────────────────────┘
```

### D2. Proctoring Events Schema
```sql
CREATE TABLE proctoring_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  interview_id UUID REFERENCES interviews(id),
  event_type TEXT NOT NULL,
  -- 'tab_switch', 'fullscreen_exit', 'face_not_detected',
  -- 'multiple_faces', 'clipboard_attempt', 'snapshot',
  -- 'face_mismatch', 'devtools_attempt'
  timestamp TIMESTAMPTZ DEFAULT now(),
  metadata JSONB DEFAULT '{}',
  -- For snapshots: { image_url: "..." }
  -- For tab_switch: { duration_ms: 3000 }
  -- For face: { face_count: 0 }
  severity TEXT DEFAULT 'low'
  -- 'low', 'medium', 'high', 'critical'
);

-- Suspicion score stored on interviews table
ALTER TABLE interviews ADD COLUMN IF NOT EXISTS
  proctoring_score JSONB DEFAULT '{}';
-- { suspicion_score: 15, total_events: 3, tab_switches: 1, ... }
```

### D3. Enhanced AI Interview Prompt Architecture
```
┌─────────────────────────────────────────┐
│           System Prompt                  │
│                                          │
│  ┌────────────────────────────────────┐  │
│  │ Persona: Professional, warm, fair  │  │
│  │ Role: Senior interviewer for {job} │  │
│  │ Company context: {org details}     │  │
│  └────────────────────────────────────┘  │
│                                          │
│  ┌────────────────────────────────────┐  │
│  │ Rubric: Per-question criteria      │  │
│  │ - Technical depth (1-5)            │  │
│  │ - Communication clarity (1-5)      │  │
│  │ - Problem-solving approach (1-5)   │  │
│  │ - Relevance to role (1-5)         │  │
│  └────────────────────────────────────┘  │
│                                          │
│  ┌────────────────────────────────────┐  │
│  │ Guardrails:                        │  │
│  │ - Never ask personal/illegal Qs    │  │
│  │ - Stay within job competencies     │  │
│  │ - Max 3 follow-ups per question    │  │
│  │ - Handle repeat/clarify requests   │  │
│  │ - Answer candidate role questions  │  │
│  └────────────────────────────────────┘  │
│                                          │
│  ┌────────────────────────────────────┐  │
│  │ Context:                           │  │
│  │ - Full transcript so far           │  │
│  │ - Candidate resume summary         │  │
│  │ - Job requirements                 │  │
│  │ - Scores so far                    │  │
│  └────────────────────────────────────┘  │
│                                          │
│  ┌────────────────────────────────────┐  │
│  │ Output format:                     │  │
│  │ {                                  │  │
│  │   "action": "follow_up|next|end",  │  │
│  │   "message": "...",                │  │
│  │   "score": { ... },                │  │
│  │   "rationale": "..."              │  │
│  │ }                                  │  │
│  └────────────────────────────────────┘  │
└─────────────────────────────────────────┘
```

### D4. Browser APIs for Proctoring
```typescript
// 1. Tab Switch Detection
document.addEventListener('visibilitychange', () => {
  if (document.hidden) logEvent('tab_switch', { action: 'left' });
  else logEvent('tab_switch', { action: 'returned' });
});

// 2. Fullscreen Enforcement
document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement) logEvent('fullscreen_exit');
});

// 3. Clipboard Blocking
['copy', 'cut', 'paste'].forEach(evt => {
  document.addEventListener(evt, (e) => {
    e.preventDefault();
    logEvent('clipboard_attempt', { type: evt });
  });
});

// 4. Right-click Prevention
document.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  logEvent('devtools_attempt', { type: 'right_click' });
});

// 5. DevTools Detection (F12, Ctrl+Shift+I)
document.addEventListener('keydown', (e) => {
  if (e.key === 'F12' ||
      (e.ctrlKey && e.shiftKey && e.key === 'I')) {
    e.preventDefault();
    logEvent('devtools_attempt', { type: 'keyboard' });
  }
});

// 6. Window Blur (catches Alt+Tab too)
window.addEventListener('blur', () => {
  logEvent('window_blur');
});

// 7. Face Detection (MediaPipe)
// @mediapipe/tasks-vision — FaceDetector
// Runs every 500ms on webcam frame
// Logs: no face, multiple faces, face changed
```

---

## PART E: EDGE CASES TO HANDLE

### Interview Flow Edge Cases
1. ✅ Candidate asks to repeat question → Re-send last message
2. ❌ Candidate says "I don't know" → Offer to rephrase or skip
3. ❌ Candidate goes off-topic → Gently redirect
4. ❌ Candidate asks about the role/company → Answer from job data
5. ❌ Candidate asks to skip a question → Allow with note
6. ❌ Candidate gives one-word answer → Probe deeper
7. ❌ Candidate gives extremely long answer → Summarize and move on
8. ❌ Candidate uses profanity → Handle gracefully
9. ❌ Candidate disconnects mid-interview → Save state, allow resume
10. ❌ Candidate's mic fails → Detect silence, offer text fallback
11. ❌ Candidate speaks non-English → Detect and handle
12. ❌ Network interruption → Reconnect logic
13. ❌ Candidate asks "how am I doing?" → Neutral encouragement
14. ❌ Candidate tries to game the system → Detect patterns

### Proctoring Edge Cases
1. ❌ Candidate covers webcam → Detect black/uniform frame
2. ❌ Candidate uses virtual background → Detect via face landmarks
3. ❌ Multiple people in frame → Alert + log
4. ❌ Candidate looks away frequently → Track gaze direction
5. ❌ Candidate reads from another screen → Eye tracking patterns
6. ❌ Audio from another person → Voice change detection
7. ❌ Candidate uses phone → Detect via face direction
8. ❌ Poor lighting → Warn candidate
9. ❌ Candidate takes too long (AFK) → Timeout with warning
10. ❌ Browser resize/minimize → Detect and log

### Technical Edge Cases
1. ❌ WebRTC/camera permission denied → Clear error + instructions
2. ❌ MediaPipe fails to load → Graceful degradation
3. ❌ Deepgram WebSocket drops → Auto-reconnect
4. ❌ ElevenLabs rate limit → Queue + fallback to browser TTS
5. ❌ Groq API timeout → Retry with backoff
6. ❌ Supabase connection lost → Local buffer + sync
7. ❌ Browser doesn't support Fullscreen API → Warn + continue
8. ❌ Mobile browser limitations → Detect and adapt

---

## PART F: EXECUTION ORDER

### Sprint 1 (Week 1-2): Video + Basic Proctoring
1. Add webcam to interview room
2. Tab switch detection
3. Fullscreen enforcement
4. Clipboard/right-click blocking
5. Pre-interview consent screen
6. Proctoring events DB table
7. Basic proctoring event logging

### Sprint 2 (Week 2-3): Face Detection + Recording
1. Integrate MediaPipe face detection
2. Face presence monitoring
3. Multi-face detection
4. Periodic snapshots
5. Session video recording
6. Suspicion score calculation

### Sprint 3 (Week 3-4): AI Intelligence Upgrade
1. Rewrite ai-interview with full context
2. Rich system prompt with persona
3. Per-question rubric scoring
4. STAR detection for behavioral
5. Adaptive follow-ups (up to 3 per Q)
6. Cross-question referencing
7. Handle all conversation edge cases

### Sprint 4 (Week 4-5): Evaluation + Recruiter UI
1. Per-answer scoring with rationale
2. Proctoring report for recruiters
3. Video playback in review
4. Enhanced evaluation report
5. Suspicion score display
6. End-to-end testing

---

## PART G: QUICK WINS (Can implement immediately)

These require minimal effort but significantly improve quality:

1. **Full transcript in LLM context** — Currently we only send current Q+A
2. **Rich system prompt** — Persona, guardrails, rubric
3. **JSON output format** — Structured responses from LLM
4. **Handle "I don't know"** — Rephrase or offer to skip
5. **Handle off-topic** — Gentle redirect
6. **Better transitions** — Reference specific things candidate said
7. **Tab switch detection** — 5 lines of JavaScript
8. **Clipboard blocking** — 3 lines of JavaScript
9. **Fullscreen mode** — 5 lines of JavaScript
10. **Pre-interview consent** — Simple checkbox UI
