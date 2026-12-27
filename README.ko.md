# ON:ALL

[English guide](README.md)

한국의 복지·일자리·창업·주거 지원을 탐색하는 로컬 데모입니다. 지원사업과 프로필은 가상 예시이며, 데모 화면은 한국어입니다.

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

## 배포 범위와 라이선스

이 패키지는 루프백 미리보기와 stdio MCP를 제공하는 로컬 데모입니다. 가상 데이터로 동작하며 기관에 실제 신청을 제출하지 않습니다. 실데이터 수집, 실계정 인증, 원격 MCP 및 외부 서버 배포는 이번 릴리스 범위 밖입니다.

ON:ALL 소스에는 [MIT 라이선스](LICENSE)를 적용했습니다. 별도 설치되는 의존성의 조건은 [제3자 고지](THIRD_PARTY.md)를 참고하세요.
