"""Summary Agent: cleans the summary, discussion points and outcomes."""


def clean_text(value):
    """Return a trimmed single-spaced string ('' for anything unusable)."""
    if not isinstance(value, str):
        return ""
    return " ".join(value.split())


def clean_list(values):
    """Return a list of unique, non-empty strings."""
    result = []
    for item in values if isinstance(values, list) else []:
        text = clean_text(item)
        if text and text not in result:
            result.append(text)
    return result


def normalise(value):
    """Lower-case and unify punctuation so quotes can be matched to the transcript."""
    text = clean_text(value).lower()
    for old, new in (("\u2019", "'"), ("\u2018", "'"), ("\u201c", '"'), ("\u201d", '"'),
                     ("\u2013", "-"), ("\u2014", "-")):
        text = text.replace(old, new)
    return text


def found_in(quote, transcript):
    """True when the quoted words really occur in the transcript."""
    quote = normalise(quote).strip(" .,\"'")
    return bool(quote) and quote in normalise(transcript)


def run(raw):
    return {
        "summary": clean_text(raw.get("summary")) or "No summary could be generated.",
        "discussion_points": clean_list(raw.get("discussion_points")),
        "outcomes": clean_list(raw.get("outcomes")),
    }
