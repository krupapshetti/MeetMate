"""MeetMate - AI-Powered Meeting-to-Action Assistant. Run with: python app.py"""
import os
import threading
import webbrowser
from pathlib import Path

from dotenv import load_dotenv
from flask import Flask, jsonify, render_template, request
from werkzeug.exceptions import HTTPException

from agents import orchestrator

# utf-8-sig also accepts .env files saved by Windows Notepad with a BOM.
load_dotenv(Path(__file__).with_name(".env"), encoding="utf-8-sig")

MAX_CHARS = 100_000
app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 2 * 1024 * 1024
app.json.sort_keys = False


@app.get("/")
def index():
    return render_template("index.html", sample=orchestrator.load_sample())


@app.get("/api/health")
def health():
    demo = orchestrator.is_demo()
    return jsonify(status="ok", mode="demo" if demo else "live",
                   model=None if demo else orchestrator.get_model())


def read_json():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise orchestrator.AnalysisError("The request must be a JSON object.", 400)
    return data


@app.post("/api/analyze")
def analyze():
    data = read_json()
    title, date, transcript = (str(data.get(k) or "").strip()
                               for k in ("title", "date", "transcript"))
    if not transcript:
        raise orchestrator.AnalysisError("Please enter or upload a meeting transcript.", 400)
    if len(transcript) < 40:
        raise orchestrator.AnalysisError("The transcript is too short to analyse.", 400)
    if len(transcript) > MAX_CHARS:
        raise orchestrator.AnalysisError(
            f"The transcript is too long (maximum {MAX_CHARS:,} characters).", 400)
    return jsonify(orchestrator.analyze(title[:200], date[:20], transcript))


@app.post("/api/clarify")
def clarify():
    data = read_json()
    meeting, answers = data.get("meeting"), data.get("answers", [])
    if not isinstance(meeting, dict) or not isinstance(answers, list):
        raise orchestrator.AnalysisError("Send a meeting object and a list of answers.", 400)
    return jsonify(orchestrator.clarify(meeting, answers))


@app.errorhandler(orchestrator.AnalysisError)
def handle_analysis_error(error):
    return jsonify(error=str(error)), error.status


@app.errorhandler(Exception)
def handle_unexpected(error):
    if isinstance(error, HTTPException):
        return jsonify(error=error.description), error.code
    app.logger.exception("Unexpected error")
    return jsonify(error="Something went wrong. See the terminal for details."), 500


if __name__ == "__main__":
    port = int(os.getenv("PORT", "5000"))
    url = f"http://127.0.0.1:{port}"
    mode = "DEMO MODE (no API key)" if orchestrator.is_demo() else f"LIVE ({orchestrator.get_model()})"
    print(f"\n  MeetMate is running at {url}  -  {mode}\n  Press Ctrl+C to stop.\n")
    if os.getenv("NO_BROWSER") != "1":
        threading.Timer(1.0, webbrowser.open, args=(url,)).start()
    app.run(host="127.0.0.1", port=port, debug=False)
