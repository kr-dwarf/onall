# Security policy

## Reporting a vulnerability

Use [GitHub private vulnerability reporting](https://github.com/kr-dwarf/onall/security/advisories/new) for suspected vulnerabilities in ON:ALL. GitHub shares the report with the repository's security maintainers. Include the affected tag or commit, demo mode, the affected component, the expected boundary and the observed behaviour. Use synthetic inputs and redact tokens, personal information and logs that contain credentials.

Please keep the report private while it is triaged. Use [public issues](https://github.com/kr-dwarf/onall/issues) for ordinary bugs and feature requests. If GitHub's reporting form is unavailable, open a public issue asking for a private contact without including the security details.

## Supported scope

Report issues reproducible on the latest release or `main`, including the static demo, sample HTTP/MCP adapters and the connected local stack. ON:ALL's release is intended for loopback use with synthetic data and local stdio MCP. Internet-facing deployment requires its own authentication, network and operational review.

## 한국어

취약점은 [GitHub 비공개 제보](https://github.com/kr-dwarf/onall/security/advisories/new)를 사용해주세요. 영향을 받는 태그 또는 커밋, 실행 모드, 문제가 보이는 구성요소, 기대했던 보안 경계와 실제 동작을 적어주세요. 가상 데이터로 재현하고 토큰과 개인정보는 가려주세요.
