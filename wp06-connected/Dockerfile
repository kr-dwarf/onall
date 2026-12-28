FROM python:3.12-slim@sha256:df5f432ededef71dda688441d1e57f631b2427541ac6cce5cf65da41745d3f76
WORKDIR /connected
COPY requirements.txt constraints-py312.txt ./
RUN pip install --no-cache-dir -c constraints-py312.txt -r requirements.txt
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONPATH=/core:/demo:/connected
COPY api.py domain.py assessment.py publication_checks.py mcp_connected.py connected.js connected.css ./
USER 10001:10001
