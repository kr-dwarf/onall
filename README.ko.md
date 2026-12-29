<p align="center">
  <img src="docs/images/hero.ko.png" width="1200" alt="ON:ALL. 지원사업 이름은 몰라도 돼요. 상황만 말하세요. 서울에서 이직과 카페 창업을 고민한다고 말하면 예비창업 사업화·멘토링은 일치, 청년 직업훈련 지원은 추가 확인, 소상공인 경영 상담은 미충족으로 나눠 보여줍니다.">
</p>

<p align="center">
  <a href="https://github.com/kr-dwarf/onall/actions/workflows/ci.yml"><img src="https://github.com/kr-dwarf/onall/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI 상태"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-146a53" alt="MIT 라이선스"></a>
  <img src="https://img.shields.io/badge/python-3.10%2B-146a53" alt="Python 3.10 이상">
</p>

<p align="center">
  <b>한국어</b> · <a href="README.md">English</a><br>
  <a href="#바로-해보기">바로 해보기</a> · <a href="#화면-바꿔-끼우기">화면 바꿔 끼우기</a> · <a href="#왜-이렇게-만들었나">왜 이렇게 만들었나</a> · <a href="#프로젝트-구조">구조</a> · <a href="CONTRIBUTING.md">기여 안내</a>
</p>

**ON:ALL**은 내 상황을 한 문장으로 말하면 복지·일자리·창업·주거 지원을 함께 찾아보고, 조건이 맞는지 이유까지 보여주는 로컬 데모입니다.

> [!NOTE]
> 화면에 나오는 지원사업 12건과 프로필은 모두 **가상 예시**입니다. 실제 자격과 마감은 각 기관의 공식 사이트에서 확인하세요.

## 한눈에 보기

<p align="center">
  <img src="docs/images/1-talk.ko.gif" width="380" alt="상황을 문장으로 입력하면 지역, 연령대, 일자리 상황, 사업자등록을 하나씩 확인한 뒤 결과를 보여주는 화면">
  <img src="docs/images/2-results.ko.png" width="380" alt="결과 6건이 조건 일치 1건, 추가 확인 3건, 조건 미충족 2건으로 나뉜 화면">
  <img src="docs/images/3-detail.ko.png" width="380" alt="예비창업 사업화·멘토링의 판단 근거. 지역 일치, 연령대 범위 전체, 사업자등록 일치가 이유와 함께 적힌 화면">
  <img src="docs/images/4-space.ko.png" width="380" alt="신청 스페이스에서 다음 할 일과 준비 체크리스트를 확인하는 화면">
</p>

## 바로 해보기

따로 설치할 패키지도 API 키도 없고, 코드를 받은 뒤에는 인터넷도 필요 없습니다. Python 3.10 이상이면 됩니다.

```sh
git clone https://github.com/kr-dwarf/onall.git
cd onall
python3 onall.py demo
```

연결 모드는 전체 저장소에서 실행하세요. `onall.py init`으로 만든 복사본에는 독립 데모만 포함됩니다.

브라우저에서 [http://127.0.0.1:8765/](http://127.0.0.1:8765/)를 여세요. Python이 없다면 `wp05-demo/index.html` 파일을 바로 열어도 됩니다.

첫 화면에서 **퇴사 후 창업 준비**를 누르거나, 아래 문장을 넣어 보세요. 연령대에 **잘 모르겠어요**라고 답하면 세 가지 결과를 한 번에 볼 수 있습니다.

```text
서울에서 이직과 카페 창업을 함께 고민하고 있어요
```

## 화면 바꿔 끼우기

지원 목록과 판정 규칙은 그대로 두고 화면만 바꿀 수 있습니다. 저장소에 한국어와 영어를 지원하는 두 번째 화면이 들어 있습니다. 이 저장소의 가상 지원 목록과 규칙을 바탕으로 Google AI Studio에서 만든 화면입니다.

| 하고 싶은 것 | 방법 |
| --- | --- |
| 설치 없이 보기 | `wp05-studio/index.html`을 두 번 눌러 엽니다. |
| 데모 서버로 보기 | `python3 onall.py demo --screen studio` |
| 기본 화면으로 돌아가기 | `python3 onall.py demo` |

룰트리와 6종 공개 게이트, 프로필 시뮬레이터, 지원 비교, 개인정보 관리 화면이 더 있습니다. 지원은 똑같은 가상 예시 12건이고, 두 화면의 판정이 같은지는 CI가 답 조합 51,840개로 비교합니다.

<table>
  <tr>
    <td width="50%"><b>1. 상황 입력</b><br><img src="docs/images/studio/1-intake.ko.png" alt="문장에서 읽은 &quot;서울&quot;을 힌트로 보여주고 맞는지 묻는 화면"></td>
    <td width="50%"><b>2. 탐색 결과</b><br><img src="docs/images/studio/2-results.ko.png" alt="답변을 반영한 12건이 조건 일치 4건, 추가 확인 5건, 조건 미충족 3건으로 나뉜 화면"></td>
  </tr>
  <tr>
    <td width="50%"><b>3. 판정 근거</b><br><img src="docs/images/studio/3-detail.ko.png" alt="청년 공공임대주택의 룰트리와 6종 공개 게이트가 모두 통과한 화면"></td>
    <td width="50%"><b>4. 신청 스페이스</b><br><img src="docs/images/studio/4-workspace.ko.png" alt="네 단계 진행 상태와 체크리스트 두 개 중 하나를 마친 화면"></td>
  </tr>
  <tr>
    <td width="50%"><b>5. 프로필 시뮬레이터</b><br><img src="docs/images/studio/5-profiles.ko.png" alt="소득·자산을 기준 초과로 바꾸자 세 건이 조건 미충족으로 바뀐 화면"></td>
    <td width="50%"><b>6. 지원 비교</b><br><img src="docs/images/studio/6-compare.ko.png" alt="주거 지원 세 건을 나란히 놓고 중복 주의를 표시한 화면"></td>
  </tr>
  <tr>
    <td width="50%"><b>7. 개인 AI · MCP/API</b><br><img src="docs/images/studio/7-ai-mcp.ko.png" alt="실제 서버 연결이 아닌 예시 응답이라고 표시된 MCP 실행 화면"></td>
    <td width="50%"><b>8. 출처 · 개인정보</b><br><img src="docs/images/studio/8-trust.ko.png" alt="동의 스위치, 저장된 기록 목록, 전체 삭제 버튼이 있는 화면"></td>
  </tr>
</table>

**개인 AI · MCP/API** 화면은 브라우저 안에서 만든 예시 응답을 보여줍니다. 실제 서버에는 연결하지 않습니다.

두 화면은 브라우저 기록을 따로 씁니다. 연결 모드는 항상 기본 화면을 씁니다. 이 화면을 고치거나 다른 화면을 만들어 끼우는 방법은 [화면 안내](wp05-studio/README.md)에 있습니다.

## 왜 이렇게 만들었나

복지로, 고용24, K-Startup, 마이홈포털처럼 공식 사이트는 이미 있습니다. 하지만 사람은 보통 지원사업 이름을 모릅니다. **자기 상황만 압니다.** ON:ALL은 그 상황에서 출발해 네 분야를 한 번에 살펴보는 실험입니다.

컴퓨터 전공이 아닌 한 사람이 AI와 함께 설계하고 만들었습니다. 프로필과 판정 방식은 설계 질문 300개에 하나씩 답하며 정했습니다. 그때 세운 원칙 가운데 이 데모에서 직접 확인할 수 있는 것들입니다.

- **모르면 모른다고 합니다.** 조건을 따질 답이 비어 있으면 일치로 넘기지 않고 `추가 확인 필요`로 남깁니다. 지원 안내에서는 섣부른 "됩니다"가 가장 위험하다고 봤습니다.
- **필요한 만큼만 묻습니다.** 창업 이야기를 해야 사업자등록을 묻습니다. 문장에서 읽은 내용은 맞는지 확인하고 다시 묻지 않습니다.
- **판정에는 이유가 붙습니다.** 지역, 연령대, 구직 상태, 사업자등록을 조건마다 따로 비교해서 보여줍니다.
- **마음대로 진행하지 않습니다.** 조건이 맞아도 **지원 준비하기**를 눌러야 신청 스페이스가 생깁니다. AI에 연결하는 MCP 도구는 읽기만 할 수 있습니다.
- **공식 사이트를 대신하지 않습니다.** 결과는 선정이나 지급을 뜻하지 않으며, 마지막 확인은 항상 기관 사이트로 이어집니다.
- **끊겼을 때도 시험합니다.** [연결 시험](wp06-connected/verify.py)은 같은 요청을 두 번 보내고 DB를 일부러 껐다 켠 뒤, 기록이 겹치거나 사라지지 않았는지 확인합니다.

이 데모의 판정에는 AI 모델을 쓰지 않습니다. 정해진 규칙으로 비교하므로 같은 답에는 같은 결과가 나옵니다. 오프라인 화면에서 입력한 내용은 브라우저 밖으로 나가지 않습니다.

## 세 가지 실행 방법

| 방법 | 필요한 것 | 판정과 저장 |
| --- | --- | --- |
| **오프라인 화면** | 브라우저 | 브라우저에서 판정하고 브라우저에 저장합니다. |
| **샘플 API·MCP** | Python | 가상 지원 목록을 읽기 전용으로 제공합니다. 계정과 DB가 없습니다. |
| **연결 데모** | Linux·WSL, Docker | 서버에서 판정하고 격리된 PostgreSQL에 저장합니다. |

처음이라면 오프라인 화면이면 충분합니다. 나머지는 필요할 때 펼쳐 보세요.

<details>
<summary><b>샘플 API와 MCP 실행하기</b></summary>

<br>

Ctrl+C로 데모를 끄고 목록 API를 켠 채 다시 실행합니다. `curl`은 다른 터미널에서 실행하세요.

```sh
python3 onall.py demo --catalog-api
curl 'http://127.0.0.1:8765/v1/catalog?category=jobs'
```

Docker 없이 샘플 목록 MCP만 쓰려면 Python 3.12 가상환경을 준비합니다.

```sh
python3.12 -m venv .venv
. .venv/bin/activate
python -m pip install -c wp06-connected/constraints-py312.txt -r wp05-demo/requirements-mcp.txt
```

MCP 클라이언트에 가상환경의 Python 경로와 인수 `["/absolute/path/onall.py", "mcp"]`를 등록하세요. 도구는 `list_programs`, `get_program` 두 개입니다.

</details>

<details>
<summary><b>연결 데모 실행하기 (Docker)</b></summary>

<br>

Linux 또는 WSL, Python 3.10 이상, Docker Engine과 Compose가 필요합니다. 첫 실행 때 이미지와 의존성을 내려받습니다.

```sh
python3 onall.py doctor --mode connected --json
python3 onall.py connected init --state ../onall-local-state --json
python3 onall.py connected start --state ../onall-local-state --json
python3 onall.py connected status --state ../onall-local-state --json
```

1. [연결 데모](http://127.0.0.1:8789/#detail/youth-rental)를 열고 **서버 신청 스페이스**로 내려갑니다.
2. `init`이 알려준 `browser_ticket_file` 파일 안의 접속 코드를 넣습니다. 코드는 브라우저에만 입력하고 채팅이나 MCP 설정에는 넣지 마세요.
3. **시연 개인 프로필**을 고르고 **MATCH**를 확인한 뒤 **지원 준비하기**를 누릅니다.

상태는 `curl --fail --silent http://127.0.0.1:8789/ready`로 확인하고, 끝나면 끕니다.

```sh
python3 onall.py connected stop --state ../onall-local-state --json
```

이전 연결 상태도 조회하고 중지할 수 있습니다. 시작 시 `state_schema_outdated`가 나오면 새 상태 폴더로 `init`을 실행하세요. 이전 볼륨은 보관됩니다.

`stop`을 해도 가상 DB와 접속 코드는 남으므로 다음에는 `start`부터 하면 됩니다. 포트가 사용 중이면 프로젝트 바깥의 새 상태 폴더로 `init`을 실행하면서 `--port 8791`처럼 다른 포트를 지정하세요.

</details>

<details>
<summary><b>연결 데모를 MCP 클라이언트에 붙이기</b></summary>

<br>

연결 데모를 켜 둔 상태에서 아래 내용을 stdio 서버로 등록합니다. 두 경로는 내 컴퓨터의 절대 경로로 바꾸세요.

```json
{
  "command": "python3",
  "args": ["/absolute/path/onall.py", "connected", "mcp", "--state", "/absolute/path/onall-local-state"]
}
```

`get_eligibility`에 `{"program_id":"youth-rental"}`을 넣어 보고, `list_workspaces`로 브라우저에서 만든 기록을 읽어 보세요. `get_workspace`까지 세 도구 모두 읽기 전용입니다.

</details>

<details>
<summary><b>자동화와 시험</b></summary>

<br>

자동화에서는 JSON의 `ok`와 종료 코드를 확인하세요. MCP 명령의 stdout에는 프로토콜 메시지만 나옵니다. 브라우저, 권한, DB 장애 복구 시험은 아래 명령으로 다시 돌려볼 수 있습니다.

```sh
bash wp06-connected/verify.sh
```

</details>

시연의 소득·자산 구간과 주택 보유는 가상 예시 기준입니다. 준비 항목은 예시 판정에 쓰인 조건과 직접 확인할 조건을 구분합니다. 샘플 API와 MCP는 버전 1의 문자열 목록 `preparation`을 유지하고 항목 유형과 관련 사실을 `preparation_details`에 추가합니다.

## 프로젝트 구조

같은 가상 지원 목록을 세 곳에서 함께 씁니다. 어디에서 판정하고 어디에 저장하는지만 다릅니다.

```mermaid
flowchart TD
    C["가상 지원 목록 12건"]
    C --> O["오프라인 화면<br/>브라우저에서 판정"]
    C --> S["샘플 API · MCP<br/>읽기 전용"]
    C --> A["연결 API<br/>서버에서 판정"]
    O --> L[("브라우저 저장소")]
    A --> D[("격리 PostgreSQL")]
    B["연결 화면"] --> A
    M["연결 MCP<br/>읽기 전용"] --> A
```

<details>
<summary><b>상황 입력부터 신청 스페이스까지</b></summary>

<br>

1. **되묻고 비교합니다.** [`intake.js`](wp05-demo/intake.js)가 필요한 정보를 되묻고, [`app.js`](wp05-demo/app.js)가 결과와 근거, 공식 포털 링크를 보여줍니다. 지원 목록은 [`samples.js`](wp05-demo/samples.js)에 있고, Python에서는 [`catalog.py`](wp05-demo/catalog.py)가 같은 카탈로그를 읽습니다. 두 모드가 같은 규칙을 사용하며, 판정 규칙이 비어 있으면 제한 없음이 명시된 경우에만 일치로 표시합니다.
2. **연결 모드에서는 프로필을 고릅니다.** [`connected.js`](wp06-connected/connected.js)가 [`api.py`](wp06-connected/api.py)에 요청하면 API가 접속 코드로 만든 세션에서 계정을 확인합니다. [`domain.py`](wp06-connected/domain.py)는 그 계정의 개인·사업체 프로필을 읽어 판정 트리에 넘깁니다. 필요한 정보가 빠지면 `UNKNOWN`이 나올 수 있습니다.
3. **누를 때만 만듭니다.** 결과를 열거나 판정만 해서는 아무것도 저장되지 않습니다. **지원 준비하기**를 누르면 연결 API가 다시 판정하고 공개 게이트를 확인한 뒤 신청 스페이스를 만듭니다. 같은 계정·지원·프로필이면 이미 있는 스페이스를 다시 씁니다. 오프라인 스페이스는 브라우저에 따로 저장됩니다. 공개 게이트는 근거 검사 6개가 모두 통과할 때만 저장을 허용합니다.
4. **MCP는 읽기만 합니다.** 연결형 [MCP](wp06-connected/mcp_connected.py)는 별도 자격값으로 계정 범위의 읽기 API만 부릅니다. 변경은 브라우저에서만 할 수 있습니다.

</details>

<details>
<summary><b>폴더 안내</b></summary>

<br>

| 경로 | 역할 |
| --- | --- |
| [`onall.py`](onall.py), [`connected_cli.py`](connected_cli.py) | 진단, 데모 시작, 연결 모드 관리 명령 |
| [`wp05-demo/`](wp05-demo/) | 화면, 되묻기, 오프라인 신청 스페이스, 샘플 API·MCP |
| [`wp05-studio/`](wp05-studio/) | 바꿔 끼우는 화면. 빌드된 파일과 React 원본 |
| [`wp06-connected/`](wp06-connected/) | 연결 화면, FastAPI, DB 스키마, MCP, Compose, 복구 시험 |
| [`wp09-candidate/app/`](wp09-candidate/app/) | 프로필·판정·증거·보안·신청 스페이스 모듈. 연결 모드가 필요한 것만 가져다 씁니다. |
| [`wp09-candidate/implementation/phase3/p3c/`](wp09-candidate/implementation/phase3/p3c/) | 격리 DB를 만들 때 쓰는 프로필 스키마 |
| [`.github/`](.github/) | 기본 동작 확인과 CI |

</details>

<details>
<summary><b>격리와 장애 복구</b></summary>

<br>

- 연결 모드는 내부 네트워크에서 돌고, 화면만 `127.0.0.1`에 엽니다. PostgreSQL 포트는 밖으로 내놓지 않습니다.
- DB와 브라우저·MCP 접속 정보는 소스 폴더 밖에 둡니다.
- `/live`는 API가 살아 있는지, `/ready`는 DB까지 닿는지 확인합니다. DB가 끊기면 `/ready`는 503을 돌려줍니다.
- 브라우저 세션은 API 메모리에 있어서 API를 다시 켜면 접속 코드를 또 넣어야 할 수 있습니다. 저장한 신청 스페이스는 남아 있습니다. 연결했던 탭에는 다시 접속하라는 안내를 표시합니다. 첫 입력 칸과 질문 화면에는 인식 범위와 새로고침 시 답변이 사라진다는 안내가 있습니다. [재사용 모듈 목록](wp09-candidate/README.md)도 확인할 수 있습니다.
- 연결형 MCP는 내 컴퓨터의 하위 프로세스로 돌며 공개 포트를 열지 않습니다.

</details>

## 지금 되는 것과 안 되는 것

| 됩니다 | 이번 공개본에는 없습니다 |
| --- | --- |
| 네 분야의 가상 지원 12건 탐색 | 실제 공고 수집 |
| 상황 되묻기, 조건 비교, 이유 보기 | 실제 로그인과 본인 확인 |
| 준비 체크리스트와 진행 상태 기록 | 기관에 신청서 제출 |
| 내 컴퓨터에서 도는 API와 읽기 전용 MCP | 원격 MCP와 공개 서버 |

자유 입력은 데모에 쓰는 지역·나이·일자리·사업·주거 표현만 알아듣습니다. 새로고침하면 답변은 사라지고, 신청 스페이스 기록은 브라우저에 남습니다.

## 함께 만들기

버그 제보와 제안은 한국어로도 영어로도 환영합니다. [기여 안내](CONTRIBUTING.md)에 재현 방법과 확인 명령이 있습니다. 보안 문제는 [보안 안내](SECURITY.md)의 비공개 경로로 알려주세요.

[MIT 라이선스](LICENSE)로 공개합니다. 따로 설치되는 의존성과 바꿔 끼우는 화면에 묶인 패키지의 조건은 [제3자 고지](THIRD_PARTY.md)에 있습니다.
