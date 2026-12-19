"""Clarification Agent: asks about gaps in tasks and applies the user's answers."""
from .deadline_agent import is_vague
from .summary_agent import clean_text


def run(tasks):
    """Build one question for every gap in an unfinished task."""
    questions = []

    def ask(task, field, question):
        questions.append({"id": f"{task['id']}-{field}", "task_id": task["id"],
                          "field": field, "question": question})

    for task in tasks:
        if task["status"] == "completed":
            continue
        title = task["title"].rstrip(".")
        if not task["owner"]:
            ask(task, "owner", f'Who is responsible for "{title}"?')
        if not task["deadline"]:
            ask(task, "deadline", f'What is the deadline for "{title}"?')
        elif is_vague(task["deadline"]):
            ask(task, "deadline",
                f'"{task["deadline"]}" is vague. What exact date should "{title}" be finished by?')
        if task["unclear_reason"]:
            ask(task, "responsibility", f'Please clarify "{title}": {task["unclear_reason"]}')
    return questions


def apply_answers(tasks, questions, answers):
    """Update tasks from the user's answers. Returns the list of resolved items."""
    by_question = {q["id"]: q for q in questions}
    by_task = {t["id"]: t for t in tasks}
    resolved = []
    for item in answers:
        if not isinstance(item, dict):
            continue
        question = by_question.get(item.get("clarification_id"))
        answer = clean_text(item.get("answer"))[:300]
        if not question or not answer:
            continue
        task = by_task[question["task_id"]]
        if question["field"] == "responsibility":
            task["notes"] = answer
            task["unclear_reason"] = ""
        else:
            task[question["field"]] = answer
        resolved.append({"question": question["question"], "answer": answer,
                         "task_id": task["id"]})
    return resolved
