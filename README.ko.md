# ON:ALL

[English guide](README.md)

한국의 복지·일자리·창업·주거 지원을 탐색하는 로컬 데모입니다. 지원사업과 프로필은 가상 예시이며, 데모 화면은 한국어입니다.

[빠른 실행](#1-브라우저-데모와-샘플-http-api) · [프로젝트 구조](#프로젝트-구조) · [기여 안내](CONTRIBUTING.md)

아래 명령은 압축을 푼 `onall` 디렉터리에서 실행하세요.

## 1. 브라우저 데모와 샘플 HTTP API

오프라인에서는 `wp05-demo/index.html`을 직접 여세요. 루프백에서 데모를 실행하려면 Python 3.10 이상이 필요합니다.

```sh
python3 onall.py doctor --json
python3 onall.py demo
```

[http://127.0.0.1:8765/](http://127.0.0.1:8765/)에서 **퇴사 후 창업 준비**를 선택하세요. 역질문과 답변 검토를 거쳐 샘플 결과, 판단 근거, 신청 스페이스를 확인할 수 있습니다.

읽기 전용 샘플 목록 API를 사용하려면 Ctrl+C로 데모를 종료한 뒤 아래 명령을 실행하세요. `curl`은 다른 터미널에서 실행합니다.

```sh
python3 onall.py demo --catalog-api
curl 'http://127.0.0.1:8765/v1/catalog?category=jobs'
```

## 2. 격리 API·브라우저·MCP

Linux 또는 WSL, Python 3.10 이상, Docker Engine·Compose가 필요합니다. 첫 빌드에서 이미지와 의존성을 다운로드하며, CLI가 가상 계정의 로컬 접속 코드를 만듭니다.

```sh
python3 onall.py doctor --mode connected --json
python3 onall.py connected init --state ../onall-local-state --json
python3 onall.py connected start --state ../onall-local-state --json
python3 onall.py connected status --state ../onall-local-state --json
```

[연결 데모](http://127.0.0.1:8789/#detail/youth-rental)의 **서버 신청 스페이스**에서 `init`이 출력한 `browser_ticket_file`의 접속 코드를 입력하세요. **시연 개인 프로필**을 선택하고 **MATCH**를 확인한 뒤 **지원 준비하기**를 누르면 API가 격리 DB에 신청 스페이스를 저장합니다. 접속 코드는 브라우저에 직접 입력하고 채팅이나 MCP 설정에 넣지 마세요.

```sh
curl --fail --silent http://127.0.0.1:8789/ready
```

스택을 켜 둔 상태에서 MCP 클라이언트에 다음 명령과 인수를 stdio로 등록하세요. 두 경로는 내 환경의 절대 경로로 바꿉니다.

```json
{
  "command": "python3",
  "args": ["/absolute/path/onall.py", "connected", "mcp", "--state", "/absolute/path/onall-local-state"]
}
```

`get_eligibility`에 `{"program_id":"youth-rental"}`을 넣어보고, `list_workspaces`로 브라우저에서 만든 기록을 확인하세요. MCP 도구는 읽기 전용입니다.

Docker 없이 샘플 목록 MCP만 실행하려면 Python 3.12 가상환경에서 `python -m pip install -c wp06-connected/constraints-py312.txt -r wp05-demo/requirements-mcp.txt`를 실행하세요. MCP 클라이언트에는 가상환경의 Python 실행 파일과 인수 `["/absolute/path/onall.py", "mcp"]`를 설정합니다.

```sh
python3 onall.py connected stop --state ../onall-local-state --json
```

`stop`은 컨테이너를 정리하고 가상 DB 볼륨과 로컬 접속 코드를 보관합니다. 상태 디렉터리가 이미 있으면 `start`부터 실행하세요. 포트가 사용 중이면 프로젝트 바깥에 새 상태 디렉터리를 초기화할 때 `--port 8791`처럼 지정합니다.

자동화에서는 JSON의 `ok`와 종료 코드를 확인하세요. MCP 명령의 stdout에는 프로토콜 메시지가 전달됩니다. 브라우저, 권한, DB 장애 복구 시험은 `bash wp06-connected/verify.sh`로 재현할 수 있습니다.

## 프로젝트 구조

ON:ALL은 하나의 가상 지원사업 목록을 세 가지 방식으로 제공합니다. 실행 모드에 따라 판정 위치와 신청 스페이스 저장 위치가 달라집니다.

| 실행 모드 | 진입점 | 판정 및 저장 |
| --- | --- | --- |
| 오프라인 브라우저 | `wp05-demo/index.html` 열기 또는 `python3 onall.py demo` | 브라우저 JavaScript가 가상 답변을 판정합니다. 신청 스페이스는 해당 출처와 가상 프로필 기준으로 브라우저 로컬 스토리지에 저장합니다. |
| 샘플 인터페이스 | 데모에 `--catalog-api` 추가 또는 SDK 환경에서 `python3 onall.py mcp` 실행 | HTTP와 stdio가 같은 읽기 전용 목록을 제공합니다. 계정이나 DB가 필요하지 않습니다. |
| 연결 데모 | `python3 onall.py connected start` 실행 후 브라우저 또는 연결형 stdio MCP 사용 | API가 로그인한 가상 계정의 프로필을 읽어 서버에서 판정하고, 신청 스페이스를 격리 PostgreSQL에 저장합니다. MCP에서는 해당 계정의 요약을 읽습니다. |

```mermaid
flowchart LR
    CLI["onall.py / connected_cli.py"]
    Catalogue["가상 지원사업 목록 · samples.js"]
    Offline["오프라인 브라우저 · 역질문과 판정"]
    Local["브라우저 로컬 스토리지"]
    ReadOnly["샘플 HTTP · stdio MCP"]
    Browser["연결 브라우저 · connected.js"]
    API["연결 API · api.py"]
    Domain["프로필 · 판정 트리 · 공개 게이트 · 신청 스페이스"]
    DB[("격리 PostgreSQL")]
    MCP["연결형 stdio MCP"]

    CLI --> Offline
    CLI --> ReadOnly
    CLI --> API
    CLI --> MCP
    Catalogue --> Offline --> Local
    Catalogue --> ReadOnly
    Catalogue --> Domain
    Browser -->|동일 출처 세션| API --> Domain --> DB
    MCP -->|별도 읽기 전용 자격| API
```

### 지원사업 탐색부터 신청 스페이스까지

1. **탐색과 판정**. [`samples.js`](wp05-demo/samples.js)는 가상 지원사업과 공식 포털 링크를 담습니다. 오프라인의 [`intake.js`](wp05-demo/intake.js)는 필요한 정보를 되묻고, [`app.js`](wp05-demo/app.js)는 판정 결과와 근거, 포털 링크를 보여줍니다. Python [`catalog.py`](wp05-demo/catalog.py)는 같은 샘플을 HTTP·MCP와 연결 모드에서 재사용합니다. 실제 자격 조건과 일정은 상세 화면에 연결된 기관 포털에서 확인합니다.
2. **연결 모드의 프로필 선택**. [`connected.js`](wp06-connected/connected.js)는 동일 출처의 [`api.py`](wp06-connected/api.py)에 요청합니다. API는 브라우저 접속 코드로 로컬 세션을 만들고 그 세션에서 계정을 확인합니다. [`domain.py`](wp06-connected/domain.py)는 기존 프로필 저장소에서 해당 계정의 개인·사업체 프로필을 읽고, 가상 Fact를 판정 트리에 전달합니다. 필수 정보가 빠지면 `UNKNOWN`이 나올 수 있습니다.
3. **사용자 요청으로 신청 스페이스 생성**. 결과 상세를 열거나 판정만 실행하면 신청 스페이스에 쓰지 않습니다. MATCH 상세에서 **지원 준비하기**를 선택하면 연결 API가 판정을 다시 평가하고 공개 게이트를 확인합니다. 같은 계정·프로그램·프로필의 스페이스를 재사용하고, 재시도 요청은 멱등성 키로 처리합니다. 다시 열 때 체크리스트와 상태 변경 이력을 반영해 현재 화면을 구성합니다. 오프라인 스페이스는 브라우저에 따로 저장됩니다.
4. **MCP 조회**. 샘플 MCP는 `list_programs`, `get_program`을 제공합니다. 연결형 [MCP 사이드카](wp06-connected/mcp_connected.py)는 로컬 stdio로 `get_eligibility`, `list_workspaces`, `get_workspace`를 제공합니다. 사이드카는 별도 자격값으로 계정 범위의 읽기 API를 호출합니다. 신청 스페이스 변경은 브라우저 세션에서 처리합니다.

### 디렉터리 안내

| 경로 | 역할 |
| --- | --- |
| [`onall.py`](onall.py), [`connected_cli.py`](connected_cli.py) | 사람과 자동화를 위한 CLI. 설치 진단, 데모 시작, 격리 상태와 Compose 수명주기 관리. |
| [`wp05-demo/`](wp05-demo/) | 정적 화면, 역질문, 오프라인 신청 스페이스, 샘플과 가벼운 HTTP·MCP 어댑터. |
| [`wp06-connected/`](wp06-connected/) | 연결 브라우저, FastAPI, 가상 프로필과 신청 스페이스 스키마, stdio MCP, Compose, 장애 복구 시험. |
| [`wp09-candidate/app/`](wp09-candidate/app/) | 재사용하는 프로필·판정·증거·보안·신청 스페이스 모듈. 연결 어댑터는 시연에 사용하는 모듈을 가져옵니다. |
| [`wp09-candidate/implementation/phase3/p3c/`](wp09-candidate/implementation/phase3/p3c/) | 격리 DB 초기화에서 재사용하는 개인·사업체 프로필 스키마. |
| [`.github/`](.github/) | 공개 사용 경로 스모크 테스트와 읽기 권한의 CI 워크플로. |

### 실행 경계와 장애 복구

연결 모드의 Compose는 기본적으로 내부 네트워크를 사용합니다. CLI가 `127.0.0.1` 미리보기 포트를 추가하며, PostgreSQL 포트는 호스트에 게시하지 않습니다. 생성된 DB와 브라우저·MCP 접속 정보는 소스 체크아웃 밖에서 관리합니다. `/live`는 API 프로세스를, `/ready`는 DB 접근까지 확인하며 DB 장애 중에는 HTTP 503을 반환합니다. 브라우저 세션은 API 메모리에 있으므로 API 재시작 뒤 접속 코드를 다시 입력해야 할 수 있습니다. `connected stop` 후 `start`로 돌아오면 가상 Workspace는 볼륨에 남습니다. 연결형 MCP는 로컬 하위 프로세스로 실행하며 공개 포트를 열지 않습니다.

재현 절차는 [기여 가이드](CONTRIBUTING.md), 비공개 취약점 제보는 [보안 안내](SECURITY.md)를 참고하세요.

## 배포 범위와 라이선스

이 패키지는 루프백 미리보기와 stdio MCP를 제공하는 로컬 데모입니다. 가상 데이터로 동작하며 기관에 실제 신청을 제출하지 않습니다. 실데이터 수집, 실계정 인증, 원격 MCP 및 외부 서버 배포는 이번 릴리스 범위 밖입니다.

ON:ALL 소스에는 [MIT 라이선스](LICENSE)를 적용했습니다. 별도 설치되는 의존성의 조건은 [제3자 고지](THIRD_PARTY.md)를 참고하세요.
