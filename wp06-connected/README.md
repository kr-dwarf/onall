# ON:ALL 화면·API·MCP 격리 연결

WP-05의 정적 파일을 같은 출처에서 제공하는 별도 FastAPI 서비스다. 지원 상세에서 격리 계정을 연결하면 기존 PostgreSQL ProfileRepository로 읽은 프로필을 선택할 수 있다. 기존 ON:ALL 규칙 트리의 MATCH 판정이 나온 경우 사용자가 **지원 준비하기**를 눌러 서버 Workspace를 만든다. Workspace의 체크리스트와 상태·이력은 이 시험 전용 DB에 남는다.

연결 소스는 합성 공고와 가상 프로필이다. 기존 Personal/Business 모델과 프로필 SQL·저장소, Rule Tree, Publication Gate, Workspace 생성 결정을 재사용하고 상태는 기존 이벤트 fold로 계산한다. 시험용 Workspace 테이블은 `connected` 스키마에만 생성한다. 브라우저 접속 코드는 이 시험용 입장 절차이며 실계정 OIDC 연결은 후속 운영 범위다.

## 검증 실행

```sh
bash wp06-connected/verify.sh
```

작업실 루트에서 실행한다. Docker Engine·Compose와 Python 3이 필요하다. 스크립트마다 새 Compose 프로젝트·내부 네트워크·DB 볼륨·임시 자격증명을 만들고 종료 시 해당 리소스를 정리한다. 기본 Compose는 호스트 포트를 게시하지 않는다. 검증 브라우저는 시험 API 컨테이너의 네트워크에서 실행한다. API 검증용 이미지는 다시 사용할 수 있다.

MCP는 연결별 자격증명으로 POST 권한 없이 제품 API에 연결한다. 별도 MCP 컨테이너에는 읽기 코드 하나만 전달한다. 도구는 `list_workspaces`, `get_workspace`, `get_eligibility`다. Workspace는 해당 계정의 제목·상태만, 자격 판정은 해당 계정 개인 프로필에 대한 결과만 반환한다. 데이터베이스 경로와 브라우저 접속 코드는 MCP에 전달하지 않는다.

기존 WP-09 앱·Edge·환경을 별도 변경 없이 유지하고 제품 경계에 내부 API 경로를 등록하지 않는다. 실제 서버 공개, 운영 DB·Loader, 공급자 자료 수집, 공개 OIDC·원격 MCP, 정책 승인 단계를 포함하려면 별도 범위와 검증이 필요하다.

## Workspace 공개 판정

신청 스페이스는 판정 재현, 평가 규칙, 사실과 출처, 규칙 출처 표기, 카탈로그 스냅샷, 저장 무결성 검사 6개가 모두 PASS일 때만 생성합니다. UNKNOWN이나 FAIL이면 HTTP 409 `publication_blocked`를 반환하며 신청 스페이스와 멱등성·변경 이력에 기록을 남기지 않습니다.
