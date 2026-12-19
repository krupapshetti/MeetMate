# MeetMate - AI-Powered Meeting-to-Action Assistant (M1-P2)

MeetMate turns a meeting transcript into a summary, decisions, assigned tasks,
deadlines, clarification questions and follow-up actions.

Built with HTML, CSS, vanilla JavaScript, Python (Flask) and the Google Gemini API.
No Node.js, database or Docker.

## 1. Extract the ZIP
Right-click `MeetMate_Project.zip` > **Extract All...**, then open the extracted
`MeetMate` folder in VS Code or Antigravity (**File > Open Folder**).

## 2. Install the Python dependencies
You need Python 3.10 or newer (https://www.python.org/downloads/ - tick
**Add python.exe to PATH** during installation). In the terminal inside `MeetMate`:

    pip install -r requirements.txt

If `pip` is not recognised, use `py -m pip install -r requirements.txt`.

## 3. Configure the Gemini API key (skip for demo mode)
1. Create a key at https://aistudio.google.com/apikey
2. Copy the example file:  `copy .env.example .env`  (macOS/Linux: `cp .env.example .env`)
3. Open `.env` and paste the key:  `GEMINI_API_KEY=your-actual-key`

`GEMINI_MODEL` sets the model (default `gemini-3.8-flash`). Restart the app after
editing `.env`. Never share or submit your `.env` file.

## 4. Run
    python app.py

(or `py app.py`)

## 5. Open in the browser
The browser opens automatically at http://127.0.0.1:5000. If not, type that address.
Stop the app with `Ctrl+C`.

## 6. Demo mode
With no API key the app shows **DEMO MODE**:
1. Open **New Meeting**, click **Load sample**, then **Analyze Meeting**.
2. The results are prepared examples for that transcript, **not live AI analysis**.
   They still pass through all the agents and their checks.
3. Other transcripts are refused until you add a key.

## Using the app
| Section | What you can do |
|---|---|
| Overview | Statistics, progress and the agent pipeline log |
| New Meeting | Type, paste or upload (.txt) a transcript |
| Meeting Summary | Summary, discussion points, outcomes |
| Decisions | Confirmed decisions, separate from pending discussions |
| Action Items | Edit tasks, mark them completed |
| Clarifications | Answer questions; the related task updates |
| Follow-ups | Next steps, suggestions, unresolved issues, next meeting |

**JSON** downloads the report. **Print / PDF** opens the print dialog; choose
"Save as PDF". Data is kept in your browser's localStorage.

## Agentic architecture
    Transcript -> Orchestrator -> one Gemini request (structured JSON)
                      |
                      +-> Summary Agent        cleans summary, points, outcomes
                      +-> Decision Agent       keeps "confirmed" only with a real, non-tentative quote
                      +-> Task Agent           rejects owners not named in the transcript
                      +-> Deadline Agent       rejects dates not written in the transcript
                      +-> Clarification Agent  asks about gaps, applies your answers
                      +-> Follow-up Agent      issues and next steps

The agents are deliberately lightweight Python modules: one model call, then
rule-based processing. This keeps it fast and cheap. The checks reduce invented
information but cannot guarantee correctness, so review AI results before use.

## API
| Method | Endpoint | Body |
|---|---|---|
| GET | `/api/health` | - |
| POST | `/api/analyze` | `{title, date, transcript}` |
| POST | `/api/clarify` | `{meeting, answers: [{clarification_id, answer}]}` |

## Troubleshooting
| Problem | Fix |
|---|---|
| Still in demo mode | The file must be named `.env` (not `.env.txt`) and sit beside `app.py`; restart |
| Model not found / quota reached | Set `GEMINI_MODEL=gemini-3.5-flash-lite` |
| Port 5000 is busy | Add `PORT=5001` to `.env` and open http://127.0.0.1:5001 |
| `ModuleNotFoundError` | Run step 2 with the same Python you use in step 4 |

With a live key, transcripts are sent to Google for analysis, so do not use
confidential meetings.
