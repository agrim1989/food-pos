FROM python:3.12-slim

WORKDIR /app

# Upgrade pip first to avoid resolver quirks
RUN pip install --no-cache-dir --upgrade pip

# Install dependencies — copied before source so this layer is cached
# independently. Requirements change → pip re-runs. Source changes → pip skips.
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy source
COPY . .

# Copy env example as default (overridden by docker-compose environment block)
RUN cp -n .env.example .env 2>/dev/null || true

EXPOSE 8000

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000", "--reload"]
