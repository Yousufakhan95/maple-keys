import argparse
import asyncio
import hashlib
import io
import json
import os
import re
import sys
from pathlib import Path
from tempfile import NamedTemporaryFile

import av
import requests
from dotenv import load_dotenv
from faster_whisper.audio import decode_audio
from google.genai.errors import APIError

from inspection import Analysis
from speech import local_analysis

ROOT = Path(__file__).resolve().parent
VISIT = re.compile(
    r"http://(?:127\.0\.0\.1|localhost|\[::1\]):\d+/api/properties/[\w-]+"
    r"/units/[\w-]+/tenancies/[\w-]+/move-(?:in|out)"
)


def arguments():
    parser = argparse.ArgumentParser(
        prog="ai/analyze",
        description="Analyze an inspection recording on the local Go API",
    )
    target = parser.add_mutually_exclusive_group(required=True)
    target.add_argument(
        "session", type=Path, nargs="?", help="session.json printed by ./replay"
    )
    target.add_argument("--visit", help="Local visit URL (also supply --recording)")
    parser.add_argument("--recording", help="Server recording ID")
    parser.add_argument(
        "--live",
        action="store_true",
        help="Stream this computer's microphone and checklist to Gemini Live",
    )
    parser.add_argument(
        "--gemini", action="store_true", help="Send audio and checklist to Google"
    )
    parser.add_argument(
        "--video", action="store_true", help="Also send the original video to Google"
    )
    parser.add_argument(
        "--publish",
        action="store_true",
        help="Append transcript and suggested notes to draft",
    )
    args = parser.parse_args()
    if args.session:
        session = json.loads(args.session.read_text())
        args.visit, args.recording = session["visitUrl"], session["recordingId"]
    if args.live and (args.video or args.publish or args.gemini):
        parser.error("--live is a separate read-only voice session")
    if not VISIT.fullmatch(args.visit) or (
        not args.live and not re.fullmatch(r"[\w-]+", args.recording or "")
    ):
        parser.error("Expected a loopback inspection URL and recording ID")
    if args.video and not args.gemini:
        parser.error("--video requires --gemini")
    if args.video and "/properties/maple-court-replay/" in args.visit:
        parser.error(
            "The replay has unrelated footage. Use --gemini alone for narration."
        )
    return args


def request(method, url, **kwargs):
    response = requests.request(
        method, url, timeout=(5, 120), allow_redirects=False, **kwargs
    )
    if not response.ok or response.is_redirect:
        raise ValueError(
            f"Inspection API returned {response.status_code} on {method} {url}"
        )
    return response


def checklist(visit_url, visit):
    baseline = {}
    if visit["type"] == "move-out":
        original = request("GET", visit_url.removesuffix("move-out") + "move-in").json()
        baseline = {item["id"]: item["rating"] for item in original["items"]}
    return [
        {
            key: item.get(key)
            for key in ("id", "room", "name", "rating", "uncheckedReason")
        }
        | {"previous": baseline.get(item["id"])}
        for item in visit["items"]
    ]


def process(args, items, media, mime):
    with av.open(
        io.BytesIO(media),
        format={
            "video/mp4": "mp4",
            "audio/mp4": "mp4",
            "video/webm": "webm",
            "audio/webm": "webm",
            "audio/mpeg": "mp3",
            "audio/wav": "wav",
        }[mime],
    ) as clip:
        visual = bool(clip.streams.video) and args.video
        if args.video and not visual:
            raise ValueError("Recording has no video track")
        if not clip.streams.audio and not visual:
            raise ValueError(
                "Recording has no audio. Use --gemini --video for silent footage."
            )
        samples = (
            decode_audio(io.BytesIO(media), sampling_rate=16000)
            if clip.streams.audio
            else None
        )
        duration = round((clip.duration or 0) / 1000) or (
            round(len(samples) / 16) if samples is not None else 0
        )
    if not duration:
        raise ValueError("Cannot determine clip duration")
    if args.gemini:
        import gemini

        result = gemini.analyze(
            os.environ["GEMINI_API_KEY"],
            samples,
            media if visual else None,
            mime,
            items,
            duration,
        )
    else:
        result = local_analysis(samples, items)
    result.validate_visit(items, duration, visual)
    return result, duration


def main():
    args = arguments()
    load_dotenv(ROOT / ".env")
    if (args.live or args.gemini) and not os.getenv("GEMINI_API_KEY"):
        raise ValueError(
            "Set GEMINI_API_KEY in ai/.env or use local analysis without Google flags"
        )
    visit = request("GET", args.visit).json()
    if visit["status"] != "draft":
        raise ValueError("This visit is no longer a draft")
    if args.live:
        import live

        return asyncio.run(live.conversation(checklist(args.visit, visit)))
    clip = next((c for c in visit["recordings"] if c["id"] == args.recording), None)
    if not clip:
        raise ValueError("Recording not in draft")
    items = checklist(args.visit, visit)
    url = f"{args.visit}/recordings/{args.recording}"
    media = request("GET", url).content
    provider = "Gemini" if args.gemini else "Whisper"
    identity = [
        visit["id"],
        args.recording,
        provider,
        args.video,
        hashlib.sha256(media).hexdigest(),
    ]
    digest = hashlib.sha256(json.dumps(identity).encode()).hexdigest()
    cache = ROOT / ".cache" / "analyses" / (digest + ".json")
    if cache.exists():
        saved = json.loads(cache.read_text())
        result = Analysis.model_validate(saved["analysis"])
        result.validate_visit(items, saved["durationMs"], args.video)
    else:
        result, duration = process(args, items, media, clip["contentType"])
        cache.parent.mkdir(parents=True, mode=0o700, exist_ok=True)
        with NamedTemporaryFile(mode="w", dir=cache.parent, delete=False) as file:
            json.dump(
                {"analysis": result.model_dump(), "durationMs": duration},
                file,
                indent=2,
            )
        Path(file.name).replace(cache)
    if args.publish:
        for index, (route, entry) in enumerate(result.entries(provider)):
            client_id = f"ai-{digest}-{index}"
            if "suggestion" in entry:
                client_id += "-classification"
            request("POST", f"{url}/{route}", json={"clientId": client_id, **entry})
        print(
            "Published transcript and suggested notes. Ratings and decisions are unchanged."
        )
    print(
        f"{provider}: {len(result.transcript)} lines, {len(result.findings)} findings, "
        f"{len(result.questions)} questions. Analysis: {cache}"
    )
    for f in result.findings:
        print(
            f"{f.timeMs / 1000:6.1f}s  Item {f.itemId}:",
            f"{f.rating}/5" if f.rating else "unchecked" if f.uncheckedReason else "",
            f.note,
        )
        if f.classification:
            print(f"  Suggested {f.classification.label}: {f.classification.reason}")
    for q in result.questions:
        print(f"{q.timeMs / 1000:6.1f}s  {q.content}")


if __name__ == "__main__":
    try:
        main()
    except APIError as error:
        sys.exit(
            f"Gemini returned {error.code}. Check model access, API key and quota."
        )
    except KeyboardInterrupt:
        sys.exit(130)
    except (OSError, ValueError, KeyError, requests.RequestException) as error:
        sys.exit(f"Inspection analysis failed: {error}")
