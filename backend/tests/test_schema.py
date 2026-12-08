from app.prompts import ANALYSIS_PROMPT
from app.schema import POLICY_NOTE, normalize_model_output
from tests.conftest import model_payload


def test_prompt_refuses_invented_campus_policy():
    assert "Do not invent University of Rochester" in ANALYSIS_PROMPT
    assert "not proof" in ANALYSIS_PROMPT


def test_clean_plastic_bottle_keeps_catalog_id():
    result = normalize_model_output(
        {
            "item_name": "plastic water bottle",
            "primary_material": "plastic",
            "additional_materials": ["cap"],
            "catalog_material_id": "plastic",
            "identification_status": "identified",
            "contamination_status": "none_visible",
            "visible_observations": ["Clear bottle."],
            "requires_clarification": False,
            "follow_up_questions": [],
            "uncertainty_reason": None,
        },
        "req-1234-abcd",
    )
    assert result.catalog_material_id == "plastic"
    assert result.requires_clarification is False
    assert "not proof" in result.contamination_note
    assert result.policy_note == POLICY_NOTE
    assert result.source == "gemini"


def test_invalid_catalog_id_is_cleared_and_not_forced():
    result = normalize_model_output(
        {
            "item_name": "ceramic mug",
            "primary_material": "ceramic",
            "catalog_material_id": "battery",
            "identification_status": "identified",
            "contamination_status": "not_applicable",
        },
        "req-1234-abcd",
    )
    assert result.catalog_material_id is None
    assert result.identification_status == "needs_clarification"


def test_unsupported_object_has_no_catalog_id_or_questions():
    result = normalize_model_output(
        {
            "item_name": "phone charger",
            "primary_material": "electronics",
            "catalog_material_id": "plastic",
            "identification_status": "unsupported",
            "contamination_status": "not_applicable",
            "follow_up_questions": ["Is there any food or liquid remaining?"],
        },
        "req-1234-abcd",
    )
    assert result.catalog_material_id is None
    assert result.follow_up_questions == []
    assert result.requires_clarification is False


def test_visible_contamination_asks_about_rinsing():
    result = normalize_model_output(
        {
            "item_name": "plastic container",
            "primary_material": "plastic",
            "catalog_material_id": "plastic",
            "identification_status": "identified",
            "contamination_status": "visible",
            "visible_observations": ["Sauce is visible inside."],
        },
        "req-1234-abcd",
    )
    assert result.contamination_status == "visible"
    assert "Can the residue be rinsed off?" in result.follow_up_questions
    assert result.requires_clarification is True
    assert "not proof" not in result.contamination_note


def test_multiple_objects_drop_catalog_match():
    result = normalize_model_output(
        {
            "item_name": "bottle and can",
            "primary_material": "mixed",
            "catalog_material_id": "plastic",
            "identification_status": "multiple_objects",
            "contamination_status": "unknown",
        },
        "req-1234-abcd",
    )
    assert result.catalog_material_id is None
    assert result.identification_status == "multiple_objects"
    assert result.requires_clarification is True


def test_malformed_payload_raises():
    try:
        normalize_model_output(["not", "an", "object"], "req-1234-abcd")
    except ValueError:
        return
    raise AssertionError("expected ValueError")


def test_mixed_material_never_gets_single_catalog_match():
    result = normalize_model_output(model_payload(
        item_name="laminated carton", primary_material="mixed paper and plastic",
        additional_materials=["paper", "plastic"], catalog_material_id="paper",
    ), "req-1234-abcd")
    assert result.identification_status == "needs_clarification"
    assert result.catalog_material_id is None
    assert result.additional_materials == ["paper", "plastic"]
    assert result.requires_clarification
    assert result.uncertainty_reason


def test_malformed_fields_are_ignored_or_normalized():
    result = normalize_model_output(model_payload(
        item_name={"name": "cup"}, identification_status=[], contamination_status={},
        additional_materials=[42, {}, "paper"], requires_clarification="false",
    ), "req-1234-abcd")
    assert result.item_name == "Unknown item"
    assert result.additional_materials == ["paper"]
    assert result.identification_status == "needs_clarification"
    assert result.contamination_status == "unknown"


def test_conflicting_catalog_material_requires_clarification():
    result = normalize_model_output(model_payload(primary_material="glass"), "req-1234-abcd")
    assert result.catalog_material_id is None
    assert result.identification_status == "needs_clarification"


def test_unknown_status_cannot_supply_catalog_id():
    result = normalize_model_output(model_payload(identification_status="unknown"), "req-1234-abcd")
    assert result.catalog_material_id is None
    assert result.requires_clarification
    assert result.uncertainty_reason


def test_special_catalog_ids_are_additive_and_never_classified_as_metal():
    for item, expected in [
        ("lithium-ion battery", "batteries"),
        ("lithium coin cell battery", "batteries"),
        ("printer ink cartridge", "ink-cartridges"),
        ("toner cartridge", "ink-cartridges"),
    ]:
        result = normalize_model_output(model_payload(
            item_name=item, primary_material="steel", catalog_material_id="steel",
        ), "req-1234-abcd")
        assert result.special_catalog_id == expected
        assert result.catalog_material_id is None


def test_no_special_match_for_multiple_items_or_chargers():
    for item, status in [("lithium-ion battery", "multiple_objects"), ("battery charger", "unsupported")]:
        result = normalize_model_output(model_payload(
            item_name=item, identification_status=status,
        ), "req-1234-abcd")
        assert result.special_catalog_id is None


def test_recognizable_milk_carton_preserves_identity_without_single_material_claim():
    result = normalize_model_output(model_payload(
        item_name="milk carton", primary_material="mixed", catalog_material_id="cardboard",
        identification_status="identified",
    ), "req-1234-abcd")
    assert result.identification_status == "identified"
    assert result.catalog_material_id is None
