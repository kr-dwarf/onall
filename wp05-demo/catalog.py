"""Read the same synthetic catalogue used by the no-server browser demo."""

import json
from pathlib import Path

PREFIX = "const SAMPLE_CATALOG = "
CATALOG_PATH = Path(__file__).with_name("samples.js")


def load_catalog():
    source = CATALOG_PATH.read_text(encoding="utf-8").splitlines()
    start = next(index for index, line in enumerate(source) if line.startswith(PREFIX))
    literal = "\n".join(source[start:]).removeprefix(PREFIX)
    catalog, end = json.JSONDecoder().raw_decode(literal)
    if catalog.get("version") != 1 or not literal[end:].startswith(";"):
        raise ValueError("Unsupported ON:ALL sample catalogue")
    for program in catalog["programs"]:
        if program.get("unrestricted") and any(program[key] for key in ("regions", "ages", "rules")):
            raise ValueError(f"Unrestricted program has rules: {program['id']}")
    return catalog


def sample_catalog(category=None, program_id=None):
    catalog = load_catalog()
    if category and category not in catalog["categories"]:
        raise ValueError("Unknown sample category")
    programs = []
    for item in catalog["programs"]:
        if category and item["category"] != category:
            continue
        if program_id and item["id"] != program_id:
            continue
        programs.append({
            "id": item["id"],
            "title": item["title"],
            "category": item["category"],
            "summary": item["description"],
            "sample_conditions": {"regions": item["regions"], "age_groups": item["ages"]},
            "preparation": item["checks"],
            "official_portal": catalog["sources"][item["category"]],
        })
    return {"schema_version": 1, "mode": "sample", "programs": programs}
