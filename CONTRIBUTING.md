# Contributing to ON:ALL

Issues and pull requests are welcome in English or Korean. Open a [GitHub issue](https://github.com/kr-dwarf/onall/issues/new) for a reproducible bug or a focused proposal. Include your OS, Python and Docker versions when relevant, the demo mode, the command or UI steps, and expected and observed behaviour. Use the [private security process](SECURITY.md) for a suspected vulnerability.

1. Fork and clone the repository, then create a branch from `main`.
2. Start with synthetic data and reproduce the issue in the relevant [architecture layer](README.md#architecture). Keep the browser, sample catalogue and connected paths consistent when changing their shared contract.
3. Run the checks below. For a UI change, include small mobile and desktop screenshots or the viewport dimensions you tested. For a new route or MCP tool, describe the account scope, permissions, and failure behaviour.
4. Open a pull request with a short rationale and your verification results. Update both README files when setup, structure or user-facing behaviour changes. Preserve the [MIT license](LICENSE) and applicable [third-party notices](THIRD_PARTY.md).
5. Keep contribution materials synthetic. Remove personal information, API keys, browser tickets, DB files, production records and internal log excerpts before sharing.

## Reproduce the CI checks

Run from the Git checkout root. The smoke check uses Python 3.12. The connected check also requires Docker Engine and Compose on Linux or WSL.

```sh
python3.12 -m venv .venv
. .venv/bin/activate
python -m pip install -c wp06-connected/constraints-py312.txt -r wp05-demo/requirements-mcp.txt
python .github/scripts/smoke.py
bash wp06-connected/verify.sh
```

For a change to the swap-in screen, edit `wp05-studio/source`, rebuild with Node.js 22 or later, and commit the built files with the source. CI rebuilds them and fails if they differ.

```sh
cd wp05-studio/source
npm ci --ignore-scripts
npm run typecheck
npm run parity
npm run build
```

The smoke script checks fresh CLI initialisation, default and opt-in HTTP behaviour, and the standalone stdio MCP catalogue. The connected verifier builds disposable Compose services and checks browser flows, account boundaries, workspace writes, MCP reads and database outage recovery. The CI audit resolves the connected Python requirements against the checked-in constraints and uses Gitleaks on the public Git history and checkout.

If you change tracked content, stage the intended paths and refresh the source manifest from the repository root on Linux or WSL. Then stage the manifest and run the checksum check.

```sh
git ls-files -z -- . ':!MANIFEST.sha256' | LC_ALL=C sort -z | xargs -0 sha256sum > MANIFEST.sha256
git add MANIFEST.sha256
sha256sum -c MANIFEST.sha256
```

## 한국어

영어와 한국어 이슈·PR 모두 환영합니다. 재현 환경, 사용 모드, 실행 순서, 기대 결과와 실제 결과를 적어주세요. 샘플 데이터로만 재현하고 화면 변경은 확인한 모바일·데스크톱 크기를 함께 적어주세요. 실행법이나 구조를 바꾸면 영어·한국어 README를 함께 갱신합니다. 취약점은 [보안 안내](SECURITY.md)의 비공개 경로로 제보해주세요.
