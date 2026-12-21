FROM postgres:17-bookworm
RUN apt-get update && apt-get install -y --no-install-recommends postgresql-17-postgis-3 && apt-get clean && rm -r /var/lib/apt/lists/*
