"""Follow-up Agent: unresolved issues, suggested actions and ordered next steps."""
from .summary_agent import clean_list, clean_text


def run(raw, tasks, pending_decisions, questions):
    """`raw` needs follow_ups, unresolved_issues and next_meeting."""
    unresolved = clean_list(raw.get("unresolved_issues"))
    next_meeting = clean_text(raw.get("next_meeting"))
    if next_meeting.lower() in {"", "null", "none", "not specified"}:
        next_meeting = None

    next_steps = []
    if questions:
        next_steps.append(f"Answer {len(questions)} open clarification question(s).")
    for task in tasks:
        if task["status"] != "completed":
            owner = task["owner"] or "Unassigned"
            due = task["deadline"] or "deadline not specified"
            next_steps.append(f"{owner}: {task['title'].rstrip('.')} ({due}).")
    if pending_decisions:
        next_steps.append(f"Revisit {len(pending_decisions)} pending discussion(s).")
    if next_meeting:
        next_steps.append(f"Attend the follow-up meeting: {next_meeting}.")

    return {
        "follow_ups": clean_list(raw.get("follow_ups")),
        "unresolved_issues": unresolved,
        "next_meeting": next_meeting,
        "next_steps": next_steps,
    }
