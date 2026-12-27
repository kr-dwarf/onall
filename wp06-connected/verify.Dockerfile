FROM mcr.microsoft.com/playwright/python:v1.56.0-noble@sha256:a7f6cf3ae520c9d670ad956572c13747ed5abdbba5123a01526f873ed1662528
COPY constraints-py312.txt /tmp/onall-constraints.txt
RUN pip install --no-cache-dir -c /tmp/onall-constraints.txt playwright==1.56.0 mcp==1.30.0
