"""ON:ALL sample catalogue tools over local MCP stdio."""

from typing import Annotated, Literal

from mcp.server.fastmcp import FastMCP
from pydantic import BaseModel, Field

from catalog import sample_catalog

mcp = FastMCP("ON:ALL sample catalogue")
Category = Literal["welfare", "jobs", "startup", "housing"]


class SampleConditions(BaseModel):
    regions: list[str]
    age_groups: list[str]


class OfficialPortal(BaseModel):
    name: str
    agency: str
    url: str


class PreparationDetail(BaseModel):
    text: str
    kind: Literal["rule", "manual", "mixed"]
    facts: list[str]


class SampleProgram(BaseModel):
    id: str
    title: str
    category: Category
    summary: str
    sample_conditions: SampleConditions
    preparation: list[str]
    preparation_details: list[PreparationDetail]
    official_portal: OfficialPortal


class CatalogResponse(BaseModel):
    schema_version: Literal[1]
    mode: Literal["sample"]
    programs: list[SampleProgram]


@mcp.tool()
def list_programs(category: Category | None = None) -> CatalogResponse:
    """List synthetic programs and official portals in a support category."""
    return CatalogResponse.model_validate(sample_catalog(category=category))


@mcp.tool()
def get_program(program_id: Annotated[str, Field(min_length=1, max_length=64, pattern=r"^[a-z0-9-]+$")]) -> CatalogResponse:
    """Read one synthetic program by its catalogue ID."""
    result = sample_catalog(program_id=program_id)
    if not result["programs"]:
        raise ValueError("Sample program not found")
    return CatalogResponse.model_validate(result)


if __name__ == "__main__":
    mcp.run(transport="stdio")
