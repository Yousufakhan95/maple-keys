from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class Record(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, str_strip_whitespace=True)


class Line(Record):
    timeMs: int = Field(ge=0)
    content: str = Field(min_length=1, max_length=4000)


class Classification(Record):
    label: Literal["Normal wear", "Damage", "Maintenance"]
    reason: str = Field(min_length=1, max_length=400)


class ClassificationSuggestion(Classification):
    rating: int = Field(ge=1, le=5)


class Finding(Record):
    itemId: int = Field(gt=0)
    timeMs: int = Field(ge=0)
    evidence: Literal["speech", "video"]
    note: str = Field(max_length=1000)
    rating: int | None = Field(ge=1, le=5)
    uncheckedReason: str | None = Field(min_length=1, max_length=400)
    classification: Classification | None


class Suggestions(Record):
    findings: list[Finding]
    questions: list[Line]


class Analysis(Suggestions):
    transcript: list[Line]

    def validate_visit(self, items, duration, visual):
        checklist = {item["id"]: item for item in items}
        for entry in [*self.transcript, *self.findings, *self.questions]:
            if entry.timeMs >= duration:
                raise ValueError(f"Timestamp outside recording: {entry.timeMs} ms")
        speech_times = {line.timeMs for line in self.transcript}
        for finding in self.findings:
            if finding.itemId not in checklist:
                raise ValueError(f"Unknown checklist item {finding.itemId}")
            if finding.evidence == "video":
                if not visual or finding.rating or finding.uncheckedReason:
                    raise ValueError(
                        "Invalid visual evidence or condition inferred from video"
                    )
            elif finding.timeMs not in speech_times:
                raise ValueError("Spoken finding has no matching transcript timestamp")
            if finding.rating and finding.uncheckedReason:
                raise ValueError("An unchecked item cannot have a rating")
            if not (finding.note or finding.rating or finding.uncheckedReason):
                raise ValueError("Empty finding")
            item = checklist[finding.itemId]
            previous = item["previous"]
            if finding.classification and not (
                previous
                and finding.rating
                and finding.rating < previous
            ):
                finding.classification = None

    def entries(self, provider):
        for line in self.transcript:
            matches = [
                f
                for f in self.findings
                if f.timeMs == line.timeMs and f.evidence == "speech"
            ]
            source = [provider]
            entry = line.model_dump()
            if len(matches) == 1:
                finding = matches[0]
                entry["itemId"] = finding.itemId
                if finding.rating:
                    source.append(f"Suggested rating {finding.rating}/5")
                if finding.uncheckedReason:
                    source.append("Reported unchecked")
            source.extend(q.content for q in self.questions if q.timeMs == line.timeMs)
            yield "transcript", {"source": " · ".join(source), **entry}
        observations = [f for f in self.findings if f.note or f.uncheckedReason]
        observations.extend(
            f
            for f in self.findings
            if f.classification and not (f.note or f.uncheckedReason)
        )
        for finding in observations:
            source = [provider, finding.evidence]
            if finding.rating and not finding.classification:
                source.append(f"Suggested rating {finding.rating}/5")
            if finding.uncheckedReason:
                source.append("Reported unchecked")
            entry = {
                "source": " · ".join(source),
                "timeMs": finding.timeMs,
                "itemId": finding.itemId,
                "content": finding.note or finding.uncheckedReason,
            }
            if finding.classification:
                entry["suggestion"] = ClassificationSuggestion(
                    rating=finding.rating, **finding.classification.model_dump()
                ).model_dump()
                entry["content"] = entry["content"] or finding.classification.reason
            yield "observations", entry
