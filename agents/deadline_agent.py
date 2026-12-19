"""Deadline Detection Agent: attaches only deadlines that the transcript states."""
import re

from .summary_agent import clean_text, found_in

MISSING = {"", "null", "none", "not specified", "unknown", "tbd", "n/a"}
VAGUE = re.compile(
    r"\b(soon|asap|as soon as possible|later|sometime|eventually|when possible|"
    r"next few (days|weeks))\b",
    re.IGNORECASE,
)


def is_vague(deadline):
    return bool(deadline) and bool(VAGUE.search(deadline))


def run(tasks, transcript):
    """Move each task's candidate deadline into place. Returns the rejected count."""
    rejected = 0
    for task in tasks:
        candidate = clean_text(task.pop("_deadline_candidate", None))
        if candidate.lower() in MISSING:
            continue
        # A date that is not written in the transcript was invented or recalculated.
        if found_in(candidate, transcript):
            task["deadline"] = candidate
        else:
            rejected += 1
    return rejected
