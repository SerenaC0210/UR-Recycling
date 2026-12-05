"""Structured scan results and the checks that keep model output inside the catalog."""

from __future__ import annotations

import re
from typing import Literal, get_args

from pydantic import BaseModel, Field

IdentificationStatus = Literal[
    "identified",
    "needs_clarification",
    "unknown",
    "multiple_objects",
    "unsupported",
]
ContaminationStatus = Literal["visible", "none_visible", "unknown", "not_applicable"]

CatalogMaterialID = Literal["plastic", "aluminum", "cardboard", "glass", "paper", "steel"]
CATALOG_MATERIAL_IDS = get_args(CatalogMaterialID)

POLICY_NOTE = (
    "University of Rochester recycling rules are not verified by this scanner. "
    "Catalog steps in the app are general notes, not a campus policy decision."
)

CONTAMINATION_NOTES = {
    "visible": (
        "Food, liquid, grease, or dirt appears to be visible. "
        "This describes the photo only."
    ),
    "none_visible": (
        "No contamination is visible in this photo. "
        "That is not proof the item is clean or accepted."
    ),
    "unknown": "The photo does not show whether the item is contaminated.",
    "not_applicable": "Visible residue is not the main question for this kind of object.",
}

FOOD_QUESTION = "Is there any food or liquid remaining?"
RINSE_QUESTION = "Can the residue be rinsed off?"
MIXED_QUESTION = "Is the item made from multiple materials?"
LABEL_QUESTION = "Is there a recycling symbol or material label?"

MATERIAL_NAMES = {name: name for name in CATALOG_MATERIAL_IDS}
MATERIAL_NAMES.update({"aluminium": "aluminum", "tin": "steel"})


class ScanResponse(BaseModel):
    request_id: str
    item_name: str
    primary_material: str
    additional_materials: list[str] = Field(default_factory=list)
    catalog_material_id: CatalogMaterialID | None = None
    identification_status: IdentificationStatus
    contamination_status: ContaminationStatus
    contamination_note: str
    visible_observations: list[str] = Field(default_factory=list)
    requires_clarification: bool
    follow_up_questions: list[str] = Field(default_factory=list)
    uncertainty_reason: str | None = None
    policy_note: str
    source: Literal["gemini"] = "gemini"


class ErrorDetail(BaseModel):
    error: str
    code: str
    request_id: str | None = None


def _clip(value: object, limit: int) -> str:
    text = " ".join(value.split()) if isinstance(value, str) else ""
    return text[:limit].strip()


def _string_list(value: object, limit: int, item_limit: int) -> list[str]:
    if isinstance(value, str):
        value = [value]
    if not isinstance(value, list):
        return []
    items: list[str] = []
    for entry in value:
        text = _clip(entry, item_limit)
        if text and text not in items:
            items.append(text)
        if len(items) >= limit:
            break
    return items


def _match_material(primary: str) -> str | None:
    # Only infer a catalog match for an exact known material name.
    return MATERIAL_NAMES.get(primary.casefold())


def _add_question(questions: list[str], question: str) -> None:
    if question not in questions and len(questions) < 4:
        questions.append(question)


def normalize_model_output(payload: object, request_id: str) -> ScanResponse:
    """Validate model JSON and apply catalog, contamination, and question rules."""

    if not isinstance(payload, dict):
        raise ValueError("Model output was not a JSON object.")

    status = payload.get("identification_status")
    if status not in get_args(IdentificationStatus):
        status = "needs_clarification"

    contamination = payload.get("contamination_status")
    if contamination not in get_args(ContaminationStatus):
        contamination = "unknown"

    item_name = _clip(payload.get("item_name"), 80) or "Unknown item"
    primary = _clip(payload.get("primary_material"), 40) or "Unknown"
    observations = _string_list(payload.get("visible_observations"), 5, 160)
    additional = _string_list(payload.get("additional_materials"), 4, 40)
    suggested_questions = _string_list(payload.get("follow_up_questions"), 4, 120)
    questions: list[str] = []
    reason = _clip(payload.get("uncertainty_reason"), 240) or None

    raw_id = _clip(payload.get("catalog_material_id"), 40).lower()
    catalog_id = raw_id if raw_id in CATALOG_MATERIAL_IDS else None

    mixed = bool(re.search(r"\b(mixed|composite|multi[- ]?material)\b", primary, re.I))
    if mixed:
        catalog_id = None
        if status in {"identified", "needs_clarification"}:
            status = "needs_clarification"
            reason = reason or "The photo suggests more than one material in the item."

    requires = payload.get("requires_clarification") is True or bool(suggested_questions)
    if status == "unsupported":
        catalog_id = None
        questions = []
        requires = False
    elif status in {"unknown", "multiple_objects"}:
        catalog_id = None
        requires = True
    elif status == "identified":
        inferred = _match_material(primary)
        # A valid model-supplied ID can cover labels such as PET or corrugated fiberboard.
        if inferred and catalog_id and catalog_id != inferred:
            catalog_id = None
        elif not catalog_id:
            catalog_id = inferred
        if not catalog_id or item_name == "Unknown item" or primary == "Unknown":
            status = "needs_clarification"
            catalog_id = None

    if status != "unsupported":
        if contamination == "visible":
            _add_question(questions, RINSE_QUESTION)
            requires = True
        elif contamination == "unknown":
            _add_question(questions, FOOD_QUESTION)
            requires = True
        if status == "multiple_objects":
            _add_question(questions, "Can you photograph one item at a time?")
        elif status in {"needs_clarification", "unknown"}:
            if not mixed:
                _add_question(questions, MIXED_QUESTION)
            _add_question(questions, LABEL_QUESTION)
        if status in {"needs_clarification", "multiple_objects", "unknown"}:
            requires = True
        for question in suggested_questions:
            _add_question(questions, question)

    if not reason and status in {"needs_clarification", "unknown", "multiple_objects"}:
        reason = {
            "needs_clarification": "The photo leaves the object, material, or visible condition uncertain.",
            "unknown": "The object could not be matched to a catalog material.",
            "multiple_objects": "More than one item is in the frame.",
        }[status]

    return ScanResponse(
        request_id=request_id,
        item_name=item_name,
        primary_material=primary,
        additional_materials=additional,
        catalog_material_id=catalog_id,
        identification_status=status,
        contamination_status=contamination,
        contamination_note=CONTAMINATION_NOTES[contamination],
        visible_observations=observations,
        requires_clarification=requires,
        follow_up_questions=questions,
        uncertainty_reason=reason,
        policy_note=POLICY_NOTE,
        source="gemini",
    )
