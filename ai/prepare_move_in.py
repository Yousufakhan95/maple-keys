import argparse
import json
import shutil
import tempfile
import uuid
from datetime import UTC, datetime
from pathlib import Path

import av

ROOT = Path(__file__).resolve().parent.parent
TEMPLATE = (
    ROOT
    / "sample/properties/maple-court/units/210/tenancies/T001/move-in/inspection.json"
)
PROPERTY_ID = "willow-court-demo"
UNIT_NUMBER = "210"
PROPERTY_NAME = "Willow Court (Demo)"


def media_metadata(video: Path) -> dict:
    with av.open(str(video)) as clip:
        audio = bool(clip.streams.audio)
        visual = bool(clip.streams.video)
        duration_ms = round((clip.duration or 0) / 1000)
    if not audio or not visual:
        raise ValueError("Move-in replay requires audio and video tracks")
    if duration_ms < 1:
        raise ValueError("Cannot determine move-in video duration")
    session_id = uuid.uuid4().hex
    return {
        "clientId": f"clip-{session_id}",
        "sessionId": f"visit-{session_id}",
        "created": datetime.now(UTC).isoformat(),
        "durationMs": duration_ms,
        "audio": audio,
        "video": visual,
    }


def checklist_items() -> list[dict]:
    source = json.loads(TEMPLATE.read_text(encoding="utf-8"))
    if not isinstance(source.get("items"), list) or not source["items"]:
        raise ValueError("Move-in inspection template has no checklist items")
    items = []
    for item in source["items"]:
        if (
            not isinstance(item.get("id"), int)
            or not item.get("room")
            or not item.get("name")
        ):
            raise ValueError(
                "Move-in inspection template has an invalid checklist item"
            )
        items.append(
            {
                "id": item["id"],
                "room": item["room"],
                "name": item["name"],
                "rating": None,
                "noteIds": [],
                "photoIds": [],
            }
        )
    return items


def prepare_move_in(video: Path) -> Path:
    video = video.resolve(strict=True)
    if not video.is_file():
        raise ValueError(f"Move-in video is not a file: {video}")
    metadata = media_metadata(video)
    items = checklist_items()
    tenancy_id = f"MOVEIN-{uuid.uuid4().hex}"
    inspection_id = f"MOVEIN-{uuid.uuid4().hex}"
    date = datetime.now(UTC).date().isoformat()
    run = Path(tempfile.mkdtemp(prefix="patry-move-in-")).resolve()
    try:
        data = run / "data"
        tenancy_dir = (
            data
            / f"properties/{PROPERTY_ID}/units/{UNIT_NUMBER}/tenancies/{tenancy_id}"
        )
        visit_dir = tenancy_dir / "move-in"
        visit_dir.mkdir(parents=True)
        unit = {
            "unitNumber": UNIT_NUMBER,
            "occupancy": "vacant",
            "inspectionStatus": "move_in_draft",
            "outgoingTenancyId": None,
            "incomingTenancyId": tenancy_id,
        }
        building = {
            "id": PROPERTY_ID,
            "name": PROPERTY_NAME,
            "units": {UNIT_NUMBER: unit},
        }
        tenancy = {
            "id": tenancy_id,
            "propertyId": PROPERTY_ID,
            "unitNumber": UNIT_NUMBER,
            "moveInDate": date,
            "moveOutDate": None,
        }
        visit = {
            "id": inspection_id,
            "tenancyId": tenancy_id,
            "type": "move-in",
            "date": date,
            "status": "draft",
            "items": items,
        }
        inputs = {
            "propertyId": PROPERTY_ID,
            "unitNumber": UNIT_NUMBER,
            "tenancyId": tenancy_id,
            "visit": "move-in",
            "scenario": "move-in",
            "dataDir": "data",
            "video": "input.mp4",
            "metadata": "metadata.json",
        }
        documents = {
            data / "properties.json": {"properties": {PROPERTY_ID: building}},
            tenancy_dir / "tenancy.json": tenancy,
            visit_dir / "inspection.json": visit,
            run / "metadata.json": metadata,
            run / "inputs.json": inputs,
        }
        for path, document in documents.items():
            path.write_text(json.dumps(document, indent=2) + "\n", encoding="utf-8")
        shutil.copyfile(video, run / "input.mp4")
    except BaseException:
        shutil.rmtree(run, ignore_errors=True)
        raise
    return run


def main():
    parser = argparse.ArgumentParser(description="Prepare an isolated move-in replay")
    parser.add_argument("video", type=Path)
    args = parser.parse_args()
    print(prepare_move_in(args.video))


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, KeyError, TypeError) as error:
        raise SystemExit(f"Could not prepare move-in replay: {error}") from error
