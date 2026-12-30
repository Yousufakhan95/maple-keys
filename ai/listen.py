import argparse
import base64
import json
import os
import re
import sys
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

import numpy as np
from google.genai.errors import APIError
from httpx2 import HTTPError
from pydantic import BaseModel, Field
from speech import NUMBERS, RATING, analyze_lines, load_model, terms, transcribe
from turns import Proposal, decision, gemini_turn


class Item(BaseModel):
    id: int = Field(gt=0)
    room: str = Field(max_length=150)
    name: str = Field(max_length=200)


class Segment(BaseModel):
    items: list[Item] = Field(min_length=1, max_length=300)
    room: str | None
    pcm: str
    pending: Proposal | None = None
    frame: str | None = Field(default=None, max_length=150000)


VIEW_CUE = re.compile(
    r"\b(?:too dark|poor lighting|glare|out of focus|blurry|obscured|"
    r"hard to see|can(?:not|'t) (?:see|make out)|"
    r"(?:closer|clearer|better|wider|different|another|second) (?:view|angle|look)|"
    r"need (?:a )?close[- ]?up)\b",
    re.IGNORECASE,
)


def camera_request(reason):
    if reason in {"too dark", "poor lighting"}:
        return "Can you add more light and hold the camera steady?"
    if reason.startswith(("closer", "need")):
        return "Can you move closer and hold the camera steady for a moment?"
    if reason.startswith("wider"):
        return "Can you step back to show the whole area?"
    return "Can you try another angle so the whole item is visible?"


def live_suggestions(transcript, items, room):
    analysis, room = analyze_lines(transcript, items, room)
    headings = {item["id"]: terms(f"{item['room']} {item['name']}") for item in items}
    findings, requests = [], []
    for finding in analysis.findings:
        note = finding.note
        cue = VIEW_CUE.search(note)
        if cue:
            requests.append(
                {"itemId": finding.itemId, "prompt": camera_request(cue[0].lower())}
            )
            clauses = re.split(
                r"[.!?;]|\bbut\b", note[: cue.start()], flags=re.IGNORECASE
            )
            note = ". ".join(part.strip() for part in clauses[:-1] if part.strip())
            if not terms(note) - headings[finding.itemId]:
                continue
            finding = finding.model_copy(update={"note": note, "uncheckedReason": None})
        if (
            not finding.rating
            and not finding.uncheckedReason
            and not terms(note) - headings[finding.itemId]
        ):
            continue
        findings.append(finding.model_dump())
        if (
            not cue
            and not finding.uncheckedReason
            and re.search(
                r"\b(?:stains?|cracks?|peeling|dark spots?)\b", note, re.IGNORECASE
            )
            and not re.search(r"\b(?:no|not|without|never)\b", note, re.IGNORECASE)
        ):
            requests.append(
                {
                    "itemId": finding.itemId,
                    "prompt": "Can you show the affected area up close, then pull back to show its full extent?",
                }
            )
    return {"room": room, "findings": findings, "viewRequests": requests}


def local_turn(transcript, items, room, pending):
    text = " ".join(line.content for line in transcript)
    if not text:
        return live_suggestions(transcript, items, room)
    correction = re.match(
        r"^(?:no(?:pe)?\b|actually\b|correction\b|i meant\b)", text, re.IGNORECASE
    )
    if len(transcript) > 1 and RATING.match(transcript[-1].content):
        transcript = [
            *transcript[:-2],
            transcript[-2].model_copy(
                update={
                    "content": transcript[-2].content + " " + transcript[-1].content
                }
            ),
        ]
    if not correction and not re.search(
        r"\b(skip|no power|no electricity|glare)\b", text, re.IGNORECASE
    ):
        return live_suggestions(transcript, items, room)
    result = {"room": room, "findings": [], "provider": "Whisper"}
    if re.search(r"\bglare\b", text, re.IGNORECASE):
        view = live_suggestions(transcript, items, room)
        if not view["viewRequests"]:
            view["question"] = "Can you change the angle?"
        return view
    if correction and not pending:
        result["question"] = "Which item should I change?"
        return result
    subject = re.split(r"\bnot\b", text, maxsplit=1, flags=re.IGNORECASE)[0]
    words = terms(subject)
    candidates = [
        item
        for item in items
        if (not correction or item["room"] == room) and words & terms(item["name"])
    ]
    if len(candidates) != 1:
        result["question"] = "Which item?"
        return result
    item = candidates[0]
    rating = RATING.search(re.sub(r"\brate at\b", "rate it", text, flags=re.IGNORECASE))
    value = rating[1].lower() if rating else None
    unchecked = re.search(
        r"\b(skip|no power|no electricity|unchecked)\b", text, re.IGNORECASE
    )
    if not unchecked and not rating:
        result["question"] = "What rating?"
        return result
    note = (
        re.sub(
            r"^(?:no(?:pe)?|actually|correction)?[,. ]*(?:I meant )?",
            "",
            subject[: rating.start()],
            flags=re.IGNORECASE,
        ).strip(" ,.")
        if rating
        else ""
    )
    if terms(note) <= terms(item["room"] + " " + item["name"]):
        note = ""
    result.update(
        action="correct" if correction else "propose",
        room=item["room"],
        findings=[
            {
                "itemId": item["id"],
                "timeMs": transcript[0].timeMs,
                "rating": None
                if unchecked
                else (int(value) if value.isdigit() else NUMBERS[value]),
                "note": note,
                "uncheckedReason": text if unchecked else None,
            }
        ],
    )
    return result


def listen(model, segment, client=None, include_transcript=False):
    samples = np.frombuffer(base64.b64decode(segment.pcm, validate=True), dtype="<i2")
    if not 0 < samples.size <= 16_000 * 16:
        raise ValueError("Invalid segment duration")
    items = [item.model_dump() for item in segment.items]
    transcript = transcribe(samples.astype(np.float32) / 32768, items, model)
    text = " ".join(line.content for line in transcript)
    answer = decision(text)
    if answer:
        return {
            "action": answer if segment.pending else "ignore",
            "room": segment.room,
            "findings": [],
        }
    if client and transcript:
        try:
            frame = (
                base64.b64decode(segment.frame, validate=True)
                if segment.frame
                else None
            )
            if frame and not frame.startswith(b"\xff\xd8\xff"):
                raise ValueError("Invalid frame")
            return gemini_turn(
                client, transcript, items, segment.room, segment.pending, frame
            )
        except (APIError, HTTPError, TimeoutError, ConnectionError) as error:
            print("Using local suggestions:", type(error).__name__, file=sys.stderr)
            if getattr(error, "code", None) == 402:
                client.close()
                result = local_turn(transcript, items, segment.room, segment.pending)
                result["creditExhausted"] = True
                return result
    result = local_turn(transcript, items, segment.room, segment.pending)
    if include_transcript and text:
        result["transcript"] = text
    return result


class Handler(BaseHTTPRequestHandler):
    def respond(self, status, body=None):
        encoded = json.dumps(body).encode() if body is not None else b""
        self.send_response(status)
        origin = self.headers.get("Origin", "")
        if re.fullmatch(r"https?://(localhost|127\.0\.0\.1|\[::1\])(:\d+)?", origin):
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Access-Control-Allow-Headers", "Content-Type")
            self.send_header("Access-Control-Allow-Methods", "POST")
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(encoded)))
        self.end_headers()
        try:
            self.wfile.write(encoded)
        except (BrokenPipeError, ConnectionResetError):
            return

    def do_OPTIONS(self):
        self.respond(204)

    def do_POST(self):
        if (
            self.path != "/listen"
            or self.headers.get_content_type() != "application/json"
        ):
            return self.respond(400)
        if self.server.client and not re.fullmatch(
            r"https?://(localhost|127\.0\.0\.1|\[::1\])(:\d+)?",
            self.headers.get("Origin", ""),
        ):
            return self.respond(403)
        try:
            length = int(self.headers.get("Content-Length", 0))
            if not 0 < length <= 1_000_000:
                return self.respond(413)
            segment = Segment.model_validate_json(self.rfile.read(length))
            if segment.frame and not self.server.frames:
                return self.respond(400)
            result = listen(
                self.server.model, segment, self.server.client, self.server.transcript
            )
            if result.pop("creditExhausted", False):
                self.server.client = None
        except ValueError:
            return self.respond(400)
        except (TimeoutError, ConnectionError):
            return self.respond(503)
        except (APIError, HTTPError, RuntimeError) as error:
            print("Analysis unavailable:", type(error).__name__, file=sys.stderr)
            return self.respond(503)
        self.respond(200, result)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(
        description="Transcribe live inspection speech on this computer"
    )
    parser.add_argument("--port", type=int, default=8787)
    parser.add_argument(
        "--lan", action="store_true", help="Allow a trusted LAN to access Whisper"
    )
    parser.add_argument(
        "--gemini",
        action="store_true",
        help="Send local transcripts and checklist labels to Gemini Flash",
    )
    parser.add_argument(
        "--frames", action="store_true", help="Allow small camera frames for Gemini"
    )
    parser.add_argument(
        "--transcript",
        action="store_true",
        help="Include speech for the paired Antigravity client",
    )
    args = parser.parse_args()
    if args.transcript and (args.lan or args.gemini):
        parser.error("Transcripts require a local Whisper listener")
    if args.frames and not args.gemini:
        parser.error("--frames requires --gemini")
    client = None
    if args.gemini:
        if args.lan:
            parser.error("Run the Gemini listener on loopback only.")
        from dotenv import load_dotenv
        from google import genai
        from google.genai import types

        load_dotenv(Path(__file__).with_name(".env"))
        key = os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY")
        if not key:
            parser.error("Set GEMINI_API_KEY for the Gemini listener.")
        client = genai.Client(
            api_key=key,
            http_options=types.HttpOptions(
                timeout=14000, retry_options=types.HttpRetryOptions(attempts=1)
            ),
        )
    with HTTPServer(
        ("0.0.0.0" if args.lan else "127.0.0.1", args.port), Handler
    ) as server:
        server.client = client
        server.transcript = args.transcript
        server.frames = args.frames
        server.model = load_model()
        print(server.server_port, flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
