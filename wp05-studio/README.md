# 바꿔 끼우는 화면 (Studio)

[English](#english)

기본 데모(`wp05-demo/`) 대신 띄워 볼 수 있는 두 번째 화면입니다. 이 저장소의 가상 지원 12건과 판정 규칙을 바탕으로 Google AI Studio에서 만들었고, 저장소에 넣으면서 아래 "ZIP에서 바꾼 것"을 고쳤습니다. 한국어와 영어를 모두 지원합니다.

## 바꾸는 방법

| 하고 싶은 것 | 방법 |
| --- | --- |
| 설치 없이 보기 | `wp05-studio/index.html`을 두 번 눌러 엽니다. |
| 데모 서버로 보기 | `python3 onall.py demo --screen studio` |
| 기본 화면으로 돌아가기 | `python3 onall.py demo` |

두 화면은 저장 기록을 따로 씁니다. 한쪽에서 전체 삭제를 눌러도 다른 쪽 신청 스페이스는 그대로입니다. 연결 모드(`onall.py connected`)는 계속 기본 화면을 씁니다.

## 알아둘 것

- 지원 12건과 프로필은 모두 가상 예시입니다.
- **개인 AI · MCP/API** 화면의 응답, 상태 코드, 접속 코드는 브라우저 안에서 만든 예시입니다. 실제 서버에 연결하지 않습니다. 진짜 샘플 API와 MCP는 [기본 README](../README.ko.md#세-가지-실행-방법)의 명령으로 실행하세요.
- 판정은 기본 화면과 같습니다. 답 조합 51,840개를 비교하는 시험이 CI에서 돕니다.
- 문장 읽기는 기본 화면과 조금 다릅니다. "청년", "중장년"에서 연령대 힌트를 더 읽습니다. "폐업했고 아직 등록은 안 했어요"는 기본 화면이 "등록 전", 이 화면이 "폐업"으로 읽습니다. 힌트는 **맞아요**를 눌러야 답이 됩니다.
- **출처 · 개인정보 관리**의 1번 스위치(상황 입력 임시 분석)는 켜짐·꺼짐만 기억하고, 상황 입력을 막지는 않습니다.

## 고쳐서 다시 만들기

원본은 `source/`에 있습니다. Node.js 22 이상이 필요합니다. `app.js`, `app.css`, `index.html`은 빌드 결과라 직접 고치지 마세요.

```sh
cd wp05-studio/source
npm ci
npm run dev        # 고치면서 보기
npm run typecheck
npm run parity     # 기본 화면과 판정 비교
npm run build      # wp05-studio/에 다시 만들기
```

다른 화면을 만들어 끼우려면 `index.html`, `app.js`, `app.css`, `favicon.png`를 같은 이름으로 바꾸면 됩니다. 데모 서버는 인라인 스크립트와 외부 글꼴, 외부 요청을 막습니다.

## ZIP에서 바꾼 것

- Google Fonts를 빼고 기기에 있는 글꼴을 씁니다. 인터넷 없이 열립니다.
- 답변으로 만든 프로필에 입력한 문장을 저장하지 않습니다.
- 저장 키를 `onall.studio.`로 나눴습니다. 원래는 기본 화면과 같은 키를 써서 서로의 기록을 덮어쓰거나 지울 수 있었습니다.
- 복사용 연결형 MCP 설정과 `/live`, `/ready` 예시를 이 저장소의 실제 명령, 포트, 응답에 맞췄습니다.
- 한국어가 단어 중간에서 줄바꿈되지 않게 했습니다.
- AI Studio 전용 설정과 쓰지 않는 패키지를 뺐습니다.

## English

A second screen you can run instead of the default demo (`wp05-demo/`). It was made with Google AI Studio on top of this repository's 12 synthetic programs and rules, then adjusted for this repository. It works in Korean and English.

| To | Do this |
| --- | --- |
| Open it with nothing installed | Double-click `wp05-studio/index.html`. |
| Serve it with the demo server | `python3 onall.py demo --screen studio` |
| Go back to the default screen | `python3 onall.py demo` |

- The two screens keep separate records. Erasing everything in one leaves the other alone. Connected mode keeps using the default screen.
- Responses, status codes and access codes on **Personal AI · MCP/API** are examples made in the browser. Nothing there connects to a server.
- Decisions match the default screen. CI compares 51,840 combinations of answers.
- Sentence reading differs slightly. This screen also reads age hints from "청년" and "중장년" and reads "폐업했고 아직 등록은 안 했어요" as closed where the default says unregistered. A hint becomes an answer only when you confirm it.
- The first switch under **Provenance & Privacy** only remembers its position. It doesn't block the situation input.
- Source is in `source/` (Node.js 22 or later). Edit it there and run `npm ci`, `npm run typecheck`, `npm run parity` and `npm run build`. Don't edit the built `index.html`, `app.js` or `app.css`.

Compared with the AI Studio export: Google Fonts removed so it opens offline, typed sentences no longer saved into profiles, separate storage keys, Korean text wrapped between words, and copyable MCP settings and `/live` and `/ready` examples matched to this repository.

License texts for the bundled packages are in [LICENSES.txt](LICENSES.txt).
