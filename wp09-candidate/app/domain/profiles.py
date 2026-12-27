from __future__ import annotations

from dataclasses import dataclass
from enum import Enum
from typing import Mapping, Optional, Tuple


class ProfileKind(str, Enum):
    PERSONAL = "PERSONAL"
    BUSINESS = "BUSINESS"


class EligibilityContextKind(str, Enum):
    PERSONAL = "PERSONAL"
    BUSINESS = "BUSINESS"


@dataclass(frozen=True)
class AccountRef:
    account_id: str

    def __post_init__(self) -> None:
        if not self.account_id.strip():
            raise ValueError("account_id must be non-empty")


@dataclass(frozen=True)
class PersonalProfile:
    profile_id: str
    account_id: str
    fact_refs: Tuple[str, ...] = ()

    def __post_init__(self) -> None:
        if not self.profile_id.strip():
            raise ValueError("personal profile_id must be non-empty")
        if not self.account_id.strip():
            raise ValueError("personal account_id must be non-empty")


@dataclass(frozen=True)
class BusinessProfile:
    profile_id: str
    account_id: str
    internal_label: str
    fact_refs: Tuple[str, ...] = ()

    def __post_init__(self) -> None:
        if not self.profile_id.strip():
            raise ValueError("business profile_id must be non-empty")
        if not self.account_id.strip():
            raise ValueError("business account_id must be non-empty")
        if not self.internal_label.strip():
            raise ValueError(
                "business profile requires an internal label"
            )


@dataclass(frozen=True)
class HouseholdContext:
    account_id: str
    aggregate_fact_refs: Tuple[str, ...] = ()

    def __post_init__(self) -> None:
        if not self.account_id.strip():
            raise ValueError("household account_id must be non-empty")

    @property
    def stores_individual_member_profiles(self) -> bool:
        return False


@dataclass(frozen=True)
class UserPreferences:
    account_id: str
    values: Mapping[str, str]

    def __post_init__(self) -> None:
        if not self.account_id.strip():
            raise ValueError("preferences account_id must be non-empty")

    @property
    def affects_eligibility_truth(self) -> bool:
        return False


@dataclass(frozen=True)
class AccountProfiles:
    account: AccountRef
    personal: PersonalProfile
    businesses: Tuple[BusinessProfile, ...] = ()
    household: Optional[HouseholdContext] = None
    preferences: Optional[UserPreferences] = None

    def __post_init__(self) -> None:
        account_id = self.account.account_id

        if self.personal.account_id != account_id:
            raise ValueError(
                "personal profile must belong to account"
            )

        seen = set()
        for business in self.businesses:
            if business.account_id != account_id:
                raise ValueError(
                    "business profile must belong to account"
                )
            if business.profile_id in seen:
                raise ValueError(
                    "duplicate business profile_id"
                )
            seen.add(business.profile_id)

        if (
            self.household is not None
            and self.household.account_id != account_id
        ):
            raise ValueError(
                "household context must belong to account"
            )

        if (
            self.preferences is not None
            and self.preferences.account_id != account_id
        ):
            raise ValueError(
                "preferences must belong to account"
            )

    def business_by_id(self, profile_id: str) -> BusinessProfile:
        matches = [
            b for b in self.businesses
            if b.profile_id == profile_id
        ]

        if not matches:
            raise LookupError("business profile not found")

        if len(matches) != 1:
            raise ValueError("ambiguous business profile")

        return matches[0]


@dataclass(frozen=True)
class EligibilityContextRef:
    account_id: str
    kind: EligibilityContextKind
    profile_id: str

    def __post_init__(self) -> None:
        if not self.account_id.strip():
            raise ValueError("eligibility account_id must be non-empty")
        if not self.profile_id.strip():
            raise ValueError("eligibility profile_id must be non-empty")


def pin_personal_context(
    profiles: AccountProfiles,
) -> EligibilityContextRef:
    return EligibilityContextRef(
        account_id=profiles.account.account_id,
        kind=EligibilityContextKind.PERSONAL,
        profile_id=profiles.personal.profile_id,
    )


def pin_business_context(
    profiles: AccountProfiles,
    business_profile_id: str,
) -> EligibilityContextRef:
    if not business_profile_id.strip():
        raise ValueError(
            "business context requires explicit profile_id"
        )

    business = profiles.business_by_id(
        business_profile_id
    )

    return EligibilityContextRef(
        account_id=profiles.account.account_id,
        kind=EligibilityContextKind.BUSINESS,
        profile_id=business.profile_id,
    )
