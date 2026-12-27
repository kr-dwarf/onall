from __future__ import annotations

from dataclasses import dataclass
from enum import Enum
from typing import Optional, Tuple

from app.security.evidence_controls import GateStatus


PUBLICATION_BLOCKED = "PUBLICATION_BLOCKED"


class PublicationCheckKind(str, Enum):
    DECISION = "DECISION"
    EVALUATION_TRACE = "EVALUATION_TRACE"
    FACT_RESOLUTION_TRACE = "FACT_RESOLUTION_TRACE"
    PROVENANCE = "PROVENANCE"
    DEPENDENCY_SNAPSHOT = "DEPENDENCY_SNAPSHOT"
    INTEGRITY_HASH = "INTEGRITY_HASH"


class PublicationChannel(str, Enum):
    UI = "UI"
    API = "API"
    MCP = "MCP"
    NOTIFICATION = "NOTIFICATION"
    WORKSPACE = "WORKSPACE"


@dataclass(frozen=True)
class PublicationGateCheck:
    kind: PublicationCheckKind
    status: GateStatus
    evidence_ref: str

    def __post_init__(self):
        if not isinstance(
            self.kind,
            PublicationCheckKind,
        ):
            raise TypeError(
                "kind must be PublicationCheckKind"
            )

        if not isinstance(
            self.status,
            GateStatus,
        ):
            raise TypeError(
                "status must be GateStatus"
            )

        if not isinstance(
            self.evidence_ref,
            str,
        ):
            raise TypeError(
                "evidence_ref must be a string"
            )

        if not self.evidence_ref.strip():
            raise ValueError(
                "evidence_ref must be non-empty"
            )


@dataclass(frozen=True)
class PublicationGateRequest:
    channel: PublicationChannel
    policy_version: str
    checks: Tuple[PublicationGateCheck, ...]

    def __post_init__(self):
        if not isinstance(
            self.channel,
            PublicationChannel,
        ):
            raise TypeError(
                "channel must be PublicationChannel"
            )

        if not isinstance(
            self.policy_version,
            str,
        ):
            raise TypeError(
                "policy_version must be a string"
            )

        if not self.policy_version.strip():
            raise ValueError(
                "policy_version must be non-empty"
            )

        if not isinstance(
            self.checks,
            tuple,
        ):
            raise TypeError(
                "checks must be an immutable tuple"
            )

        for check in self.checks:
            if not isinstance(
                check,
                PublicationGateCheck,
            ):
                raise TypeError(
                    "checks must contain "
                    "PublicationGateCheck"
                )


@dataclass(frozen=True)
class PublicationGateResult:
    channel: PublicationChannel
    policy_version: str
    status: GateStatus
    code: Optional[str]
    reasons: Tuple[str, ...]

    @property
    def blocked(self):
        return self.code == PUBLICATION_BLOCKED

    @property
    def passed(self):
        return (
            self.status is GateStatus.PASS
            and not self.blocked
        )


def evaluate_publication_gate(
    request: PublicationGateRequest,
) -> PublicationGateResult:
    if not isinstance(
        request,
        PublicationGateRequest,
    ):
        raise TypeError(
            "request must be PublicationGateRequest"
        )

    kinds = tuple(
        check.kind
        for check in request.checks
    )

    duplicate_kinds = sorted(
        {
            kind
            for kind in kinds
            if kinds.count(kind) > 1
        },
        key=lambda item: item.value,
    )

    if duplicate_kinds:
        return PublicationGateResult(
            channel=request.channel,
            policy_version=request.policy_version,
            status=GateStatus.FAIL,
            code=PUBLICATION_BLOCKED,
            reasons=tuple(
                "DUPLICATE_REQUIRED_CHECK:{}".format(
                    kind.value
                )
                for kind in duplicate_kinds
            ),
        )

    supplied = set(kinds)
    required = set(PublicationCheckKind)

    missing = sorted(
        required - supplied,
        key=lambda item: item.value,
    )

    if missing:
        return PublicationGateResult(
            channel=request.channel,
            policy_version=request.policy_version,
            status=GateStatus.FAIL,
            code=PUBLICATION_BLOCKED,
            reasons=tuple(
                "MISSING_REQUIRED_CHECK:{}".format(
                    kind.value
                )
                for kind in missing
            ),
        )

    nonpass = sorted(
        (
            check
            for check in request.checks
            if check.status is not GateStatus.PASS
        ),
        key=lambda item: item.kind.value,
    )

    if nonpass:
        return PublicationGateResult(
            channel=request.channel,
            policy_version=request.policy_version,
            status=GateStatus.FAIL,
            code=PUBLICATION_BLOCKED,
            reasons=tuple(
                "NONPASS:{}:{}".format(
                    check.kind.value,
                    check.status.value,
                )
                for check in nonpass
            ),
        )

    return PublicationGateResult(
        channel=request.channel,
        policy_version=request.policy_version,
        status=GateStatus.PASS,
        code=None,
        reasons=(),
    )
