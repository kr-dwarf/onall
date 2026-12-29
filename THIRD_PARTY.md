# Third-party notices

The table records distribution metadata for Python 3.12 on Linux x86-64. Versions are pinned in `wp06-connected/constraints-py312.txt`. A standalone sample MCP installation uses a subset of these packages. Docker and pip install the listed dependencies separately, with their own license and notice files. The ON:ALL source archive contains no dependency wheels or container images.

| Python dependency | Version | License in metadata | License or notice files |
| --- | --- | --- | --- |
| annotated-doc | 0.0.7 | MIT | 1 |
| annotated-types | 0.8.0 | MIT | 1 |
| anyio | 4.16.0 | MIT | 1 |
| attrs | 26.1.0 | MIT | 1 |
| certifi | 2026.11.20 | Mozilla Public License 2.0 (MPL 2.0) | 1 |
| cffi | 2.1.1 | MIT-0 | 1 |
| click | 8.5.1 | BSD-3-Clause | 1 |
| cryptography | 51.0.1 | Apache-2.0 OR BSD-3-Clause | 3 |
| fastapi | 0.169.0 | MIT | 1 |
| h11 | 0.16.0 | MIT License | 1 |
| httpcore | 1.0.9 | BSD-3-Clause | 1 |
| httpx | 0.29.0 | BSD-3-Clause | 1 |
| httpx-sse | 0.4.3 | MIT | 1 |
| idna | 3.22 | BSD-3-Clause | 1 |
| jsonschema | 4.26.0 | MIT | 1 |
| jsonschema-specifications | 2025.9.1 | MIT | 1 |
| mcp | 1.30.0 | MIT License | 1 |
| opentelemetry-api | 1.46.2 | Apache-2.0 | 1 |
| psycopg | 3.3.11 | LGPL-3.0-only | 1 |
| psycopg-binary | 3.3.11 | LGPL-3.0-only | 1 |
| pycparser | 3.12 | BSD-3-Clause | 1 |
| pydantic | 2.14.4 | MIT | 1 |
| pydantic-settings | 2.16.4 | MIT | 1 |
| pydantic_core | 2.50.5 | MIT | 1 |
| PyJWT | 2.15.1 | MIT | 2 |
| python-dotenv | 1.2.5 | BSD-3-Clause | 1 |
| python-multipart | 0.0.37 | Apache-2.0 | 1 |
| referencing | 0.37.0 | MIT | 1 |
| rpds-py | 2026.12.2 | MIT | 1 |
| sse-starlette | 5.0.0 | BSD-3-Clause | 2 |
| starlette | 1.11.2 | BSD-3-Clause | 1 |
| typing-inspection | 0.4.5 | MIT | 1 |
| typing_extensions | 4.16.0 | PSF-2.0 | 1 |
| uvicorn | 0.58.0 | BSD-3-Clause | 1 |

`certifi` declares MPL 2.0. Psycopg and its binary package declare LGPL-3.0-only. These dependencies retain their own licenses. Redistribution of binary wheels or container images calls for separate review of the bundled libraries, OS packages, and their distribution terms.

The services use the Python and PostgreSQL Official Images. The optional verifier downloads the Microsoft Playwright image and Playwright for Python. Their components and OS packages retain their own licenses. [Python image sources](https://github.com/docker-library/python) · [PostgreSQL image sources](https://github.com/docker-library/postgres) · [Playwright for Python](https://github.com/microsoft/playwright-python)

The default browser demo (`wp05-demo/`) ships synthetic samples, original interface assets, and links to official portals.

The swap-in screen (`wp05-studio/`) was made with Google AI Studio on top of this repository's catalogue and rules. Its built `app.js` and `app.css` contain code from the packages below. Their full license texts are in [`wp05-studio/LICENSES.txt`](wp05-studio/LICENSES.txt).

| Bundled package | Version | License |
| --- | --- | --- |
| react, react-dom | 19.3.1 | MIT |
| scheduler | 0.28.0 | MIT |
| lucide-react (icons) | 0.546.0 | ISC, with MIT parts from Feather |
| tailwindcss (generated styles) | 4.3.5 | MIT |

Vite, TypeScript and the other build tools are installed separately from `wp05-studio/source/package-lock.json` and are not shipped.
