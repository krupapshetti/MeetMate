"""Decision Agent: separates confirmed decisions from pending discussions.

A decision stays "confirmed" only if its supporting quote is really in the
transcript and the quote is not worded as a suggestion or question.
"""
import re

from .summary_agent import clean_text, found_in

TENTATIVE = re.compile(
    r"\b(maybe|might|perhaps|we could|could we|should we|what if|not sure|"
    r"let's think|think about it|to be decided|tbd)\b|\?\s*$",
    re.IGNORECASE,
)


def run(raw, transcript):
    confirmed, pending = [], []
    for item in raw.get("decisions") or []:
        if not isinstance(item, dict):
            continue
        text = clean_text(item.get("text"))
        if not text:
            continue
        evidence = clean_text(item.get("evidence"))
        entry = {"text": text, "evidence": evidence, "note": ""}
        if item.get("status") != "confirmed":
            pending.append(entry)
        elif not found_in(evidence, transcript):
            entry["note"] = "Moved to pending: no matching quote found in the transcript."
            pending.append(entry)
        elif TENTATIVE.search(evidence):
            entry["note"] = "Moved to pending: worded as a suggestion, not an agreement."
            pending.append(entry)
        else:
            confirmed.append(entry)
    return {"confirmed": confirmed, "pending": pending}
