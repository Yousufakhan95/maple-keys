import re
from pathlib import Path

from inspection import Analysis, Finding, Line

NUMBERS = {
    "one": 1,
    "two": 2,
    "to": 2,
    "too": 2,
    "three": 3,
    "four": 4,
    "for": 4,
    "five": 5,
}
RATING = re.compile(
    r"\brate (?:it|at|this|the [\w -]+?) (?:a )?(" + "|".join(NUMBERS) + r"|[1-5])\b",
    re.IGNORECASE,
)
UNCHECKED = re.compile(r"\b(unchecked|not checked|not inspected)\b", re.IGNORECASE)


def lines(words):
    result = []
    phrase = []
    last = offset = 0
    for start, end, word in words:
        if not word.strip():
            continue
        if phrase and (start - last > 1050 or start - offset > 15000):
            result.append(Line(timeMs=offset, content=" ".join(phrase)))
            phrase = []
        if not phrase:
            offset = start
        phrase.append(word.strip())
        last = end
        text = " ".join(phrase)
        if RATING.search(text) or UNCHECKED.search(text):
            result.append(Line(timeMs=offset, content=text))
            phrase = []
    if phrase:
        result.append(Line(timeMs=offset, content=" ".join(phrase)))
    return result


def load_model():
    from faster_whisper import WhisperModel

    cache = Path(__file__).resolve().parent / ".cache"
    return WhisperModel(
        "small.en",
        device="cpu",
        compute_type="int8",
        cpu_threads=6,
        download_root=str(cache),
    )


def transcribe(audio, items, model=None):
    streaming = model is not None
    if model is None:
        model = load_model()
    terms = dict.fromkeys(
        term for item in items for term in (item["room"], item["name"])
    )
    prompt = "Property inspection. Rate it 1. Rate it 2. Rate it 3. Rate it 4. Rate it 5. Unchecked. "
    if streaming:
        prompt += "Add a note. "
    segments, _ = model.transcribe(
        audio,
        initial_prompt=prompt + ", ".join(terms),
        word_timestamps=True,
        beam_size=1 if streaming else 5,
        max_new_tokens=80 if streaming else None,
        condition_on_previous_text=False,
        vad_filter=True,
        vad_parameters={"min_silence_duration_ms": 350, "speech_pad_ms": 150},
    )
    return lines(
        (round(w.start * 1000), round(w.end * 1000), w.word)
        for segment in segments
        for w in segment.words
    )


def terms(text):
    return {
        word.removesuffix("ing").removesuffix("top").removesuffix("s")
        for word in re.findall("[a-z]+", text.lower())
        if word not in {"a", "and", "the", "of", "is", "in", "it", "room"}
    }


def match_item(text, items, room):
    rooms = {item["room"] for item in items}
    for name in sorted(rooms, key=len, reverse=True):
        prefix = re.match(r"^(?:the )?" + re.escape(name) + r"\b", text, re.IGNORECASE)
        if prefix:
            room = name
            text = text[prefix.end() :].lstrip(" .,")
            break
    if re.search(
        r"\bsomewhere\b|\b(?:another|different)\b(?!\s+(?:angle|view|look)\b)",
        text,
        re.IGNORECASE,
    ):
        return room, None
    heading = terms(" ".join(re.split(r"[.,]", text)[0].split()[:4]))
    candidates = []
    for item in items:
        if room and item["room"] != room:
            continue
        score = len(heading & terms(item["name"]))
        if score:
            candidates.append((score, item["id"]))
    candidates.sort(reverse=True)
    if not candidates or len(candidates) > 1 and candidates[0][0] == candidates[1][0]:
        return room, None
    return room, candidates[0][1]


def local_analysis(audio, items):
    return analyze_lines(transcribe(audio, items), items, None)[0]


def analyze_lines(transcript, items, room):
    findings, questions = [], []
    for line in transcript:
        text = line.content
        room, item = match_item(text, items, room)
        if not item:
            questions.append(Line(timeMs=line.timeMs, content=f"Which item? {text}"))
            continue
        match = RATING.search(text)
        unchecked = UNCHECKED.search(text)
        if (
            match
            and unchecked
            or re.search(r"\b(don't|do not|never) rate\b", text, re.IGNORECASE)
        ):
            questions.append(
                Line(timeMs=line.timeMs, content=f"Confirm condition: {text}")
            )
            continue
        rating = None
        if match:
            value = match[1].lower()
            rating = int(value) if value.isdigit() else NUMBERS[value]
        note = text[: match.start()].rstrip(" .,") if match else text
        note = re.sub(r"(?i)[., ]*add a note(?:[, ]+and)?$", "", note)
        checklist_item = next(i for i in items if i["id"] == item)
        if rating and terms(note) <= terms(
            checklist_item["room"] + " " + checklist_item["name"]
        ):
            note = ""
        findings.append(
            Finding(
                itemId=item,
                timeMs=line.timeMs,
                evidence="speech",
                note=note,
                rating=rating,
                uncheckedReason=text if unchecked else None,
                classification=None,
            )
        )
    return Analysis(transcript=transcript, findings=findings, questions=questions), room
