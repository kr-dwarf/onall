# 재사용 모듈

연결 모드는 아래 모듈 중 프로필 조회, 판정, 요청 파싱과 신청 스페이스에 필요한 경로를 사용합니다. 원래 계약을 유지하기 위해 포함한 모듈도 있습니다.

격리 브라우저·API·MCP 검증을 실행하면서 제품 프로세스에 Python `sys.setprofile`과 `threading.setprofile`을 적용했습니다. `/core/app/`에서 실행된 함수 이름을 기록하고 모듈 로딩과 클래스 정의는 집계에서 제외했습니다. 표의 “직접”은 연결 어댑터에서 직접 import하는 모듈입니다. 호출 분류는 이 합성 시나리오에서 관찰한 범위입니다.

| 모듈 | 역할 | 연결 모드에서의 상태 | 단위 시험 |
| --- | --- | --- | --- |
| `db/credentials` | 역할별 DB DSN과 읽기 접속 옵션 | 미호출 · 재사용 후보. 연결 모드 자체 DSN을 사용 | [DB 어댑터](../tests/test_db_adapters.py) |
| `domain/evaluation_context` | 재평가 의존성과 현재 결과 승격, 쓰기 버전 | 미호출 · 재사용 후보 | [평가 맥락](../tests/reused/test_evaluation_context.py) |
| `domain/fact_registry` | 사실 정의와 분류표 버전, 매핑 | 미호출 · 재사용 후보 | [사실 등록](../tests/reused/test_fact_registry.py) |
| `domain/fact_resolution` | 사실 충돌, 대체와 평가용 고정 | 미호출 · 재사용 후보 | [사실 확인](../tests/reused/test_fact_resolution.py) |
| `domain/facts` | 사실의 상태·출처·보관 모델 | 미호출 · 재사용 후보. 데모는 합성 값·출처 행을 읽음 | [사실 모델](../tests/reused/test_fact.py) |
| `domain/profiles` | 계정별 맥락과 개인·사업 프로필 | 직접 · 개인·사업 맥락 고정 호출 | [DB 어댑터](../tests/test_db_adapters.py) |
| `eligibility/publication_gate` | 필수 근거 여섯 종류의 공개 허용 | 직접 · 신청 스페이스 생성에서 호출 | [게이트](../tests/reused/test_publication_gate.py), [증거 판정](../tests/test_publication_checks.py) |
| `eligibility/rule_tree` | AND·OR·NOT 및 UNKNOWN 결합 | 직접 · 합성 판정에서 호출 | [판정 트리](../tests/reused/test_rule_tree.py) |
| `eligibility/source_change` | 추출 불확실성과 원본 변경 영향 | 미호출 · 재사용 후보 | [원본 변경](../tests/reused/test_source_change.py) |
| `eligibility/source_extraction` | 추출 스냅샷과 조회 범위 증거 | 미호출 · 재사용 후보 | [원본 추출](../tests/reused/test_source_extraction.py) |
| `eligibility/unified_contract` | 판정 열거형과 규칙·스냅샷 계약 | 직접 · 신청 근거 모델의 생성·검증 호출 | [통합 계약](../tests/reused/test_unified_eligibility.py) |
| `profile_service/repository` | 계정별 구조 프로필 읽기·쓰기 | 직접 · 개인 조회와 사업 목록 조회 호출 | [DB 어댑터](../tests/test_db_adapters.py) |
| `profile_service/sensitive_withdrawal_evidence` | 철회와 처리 차단 증거 | 미호출 · 재사용 후보 | [독립 계약](../tests/reused/test_detached_records.py) |
| `routes/internal_boundary` | 요청 본문 크기·형식과 내부 인증 경계 | 직접 · 요청 본문 검증 호출 | [API 격리 검증](../wp06-connected/verify.py) |
| `security/account_recovery` | 복구 사례와 차단 근거 이력 | 미호출 · 재사용 후보 | [독립 계약](../tests/reused/test_detached_records.py) |
| `security/compliance_registry` | 처리자, 이전 및 운영 승인 요건 | 미호출 · 재사용 후보 | [준수 등록](../tests/reused/test_compliance_registry.py) |
| `security/erasure` | 삭제 수명주기와 외부 삭제 증거 | 미호출 · 재사용 후보 | [삭제 수명주기](../tests/reused/test_erasure.py) |
| `security/erasure_policy` | 삭제 의존성과 정책 변경 재검증 | 미호출 · 재사용 후보 | [삭제 정책](../tests/reused/test_erasure_policy.py) |
| `security/evidence_controls` | 증거 해시·복구·패치·스캔 상태 | 직접 · `GateStatus`만 참조, 함수 미호출 · 재사용 후보 | [증거 제어](../tests/reused/test_evidence_controls.py) |
| `security/identity_link` | 외부 계정 연결 전 소유·동의 확인 | 미호출 · 재사용 후보 | [독립 계약](../tests/reused/test_detached_records.py) |
| `security/identity_session` | OIDC 반환 및 세션 저장 정책 | 미호출 · 재사용 후보. 데모는 별도 로컬 티켓 세션 사용 | [세션 계약](../tests/reused/test_identity_session.py) |
| `security/identity_unlink` | 외부 계정 해제의 소유·수집 중지 검증 | 미호출 · 재사용 후보 | [독립 계약](../tests/reused/test_detached_records.py) |
| `security/privacy_hard_gates` | 민감정보 철회 및 개인정보 운영 차단 | 미호출 · 재사용 후보 | [개인정보 게이트](../tests/reused/test_privacy_hard_gates.py) |
| `security/privacy_registry` | 목적별 동의 이력 및 데이터 목록 | 미호출 · 재사용 후보 | [동의·등록](../tests/reused/test_privacy_registry.py) |
| `workspace` | 신청 스페이스의 프로필 결합과 멱등성 | 직접 · 스페이스 생성·중복 판정 호출 | [신청 스페이스](../tests/reused/test_workspace_identity.py) |
| `workspace_lifecycle` | 이벤트를 읽어 신청 상태 재구성 | 직접 · 연결 스페이스 화면을 구성할 때 호출 | [브라우저·API 검증](../wp06-connected/verify.py) |

DB 자격 구성과 프로필 저장소 단위 시험은 `psycopg`가 필요합니다. 해당 패키지가 없는 환경에서는 `NOT_RUN`으로 표시하며, CI의 connected 작업이 공개 연결 모드 의존성으로 실행합니다.
