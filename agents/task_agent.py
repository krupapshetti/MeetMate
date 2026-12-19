"""Task Assignment Agent: builds the task list and checks who owns each task."""
import re

from .summary_agent import clean_text, found_in, normalise

NOT_A_PERSON = {"", "null", "none", "unassigned", "not specified", "unknown", "tbd",
                "someone", "somebody", "anyone", "team", "the team", "we", "everyone",
                "all", "us"}
SEVERAL_PEOPLE = re.compile(r",|&|/|\band\b|\bor\b", re.IGNORECASE)


def check_owner(value, transcript):
    """Return the owner only if it is a real name mentioned in the transcript."""
    owner = clean_text(value)
    if owner.lower() in NOT_A_PERSON:
        return None
    first_name = re.escape(normalise(owner).split()[0])
    if not re.search(rf"(?<!\w){first_name}(?!\w)", normalise(transcript)):
        return None
    return owner


def run(raw, transcript):
    tasks = []
    for item in raw.get("tasks") or []:
        if not isinstance(item, dict):
            continue
        title = clean_text(item.get("title"))
        if not title:
            continue
        owner = check_owner(item.get("owner"), transcript)
        evidence = clean_text(item.get("evidence"))

        reason = ""
        if item.get("responsibility_unclear") is True:
            reason = clean_text(item.get("unclear_reason")) or "Responsibility is not clearly stated."
        elif owner and SEVERAL_PEOPLE.search(owner):
            reason = "More than one person is named; one accountable owner is needed."
        elif not found_in(evidence, transcript):
            reason = "This task could not be matched to a line in the transcript. Please confirm it."

        tasks.append({
            "id": f"T{len(tasks) + 1}",
            "title": title,
            "owner": owner,
            "deadline": None,
            "status": "pending",
            "unclear_reason": reason,
            "evidence": evidence,
            "notes": "",
            # Kept temporarily for the Deadline Agent.
            "_deadline_candidate": item.get("deadline"),
        })
    return tasks
