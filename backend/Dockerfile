FROM python:3.11-slim

WORKDIR /app

# Install system dependencies needed for compiling python packages
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    libpq-dev \
    && rm -rf /var/lib/apt/lists/*

# Copy requirements
COPY backend/requirements.txt /app/backend/requirements.txt
COPY ai_core/requirements.txt /app/ai_core/requirements.txt

# Install python dependencies
RUN pip install --no-cache-dir -r /app/backend/requirements.txt
RUN pip install --no-cache-dir -r /app/ai_core/requirements.txt

# Copy source code
COPY backend /app/backend
COPY ai_core /app/ai_core

# Set python path
ENV PYTHONPATH=/app:/app/backend

# Expose backend port
EXPOSE 8000

# Start backend app
CMD ["uvicorn", "backend.app.main:app", "--host", "0.0.0.0", "--port", "8000"]
