# Step 1: install the packages with uv.
FROM python:3.12-slim AS build
COPY --from=ghcr.io/astral-sh/uv:0.14.0 /uv /bin/
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy UV_NO_DEV=1 UV_PYTHON_DOWNLOADS=never
WORKDIR /app
COPY pyproject.toml uv.lock ./
RUN uv sync --locked

# Step 2: a clean image with only the packages and our code, run by a user who isn't root.
FROM python:3.12-slim
RUN useradd --system --no-create-home api
WORKDIR /app
COPY --from=build /app/.venv .venv
COPY alembic.ini ./
COPY app app
COPY migrations migrations
ENV PATH="/app/.venv/bin:$PATH" PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
USER api
CMD ["python", "-m", "app.start"]
