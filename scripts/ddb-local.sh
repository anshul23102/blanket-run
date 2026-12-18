#!/usr/bin/env bash
# Runs DynamoDB Local (in-memory) on port 8000 for tests and local dev.
# Downloads it once, only from the official AWS URL, into ./dynamodb-local (gitignored).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DIR="$ROOT/dynamodb-local"
URL="https://d1ni2b6xgvw0s0.cloudfront.net/v2.x/dynamodb_local_latest.tar.gz"
PORT="${DDB_PORT:-8000}"

if [ ! -f "$DIR/DynamoDBLocal.jar" ]; then
  echo "Downloading DynamoDB Local from $URL"
  mkdir -p "$DIR"
  curl -fsSL "$URL" -o "$DIR/dynamodb_local_latest.tar.gz"
  tar -xzf "$DIR/dynamodb_local_latest.tar.gz" -C "$DIR"
  rm -f "$DIR/dynamodb_local_latest.tar.gz"
fi

cd "$DIR"
exec java -Djava.library.path=./DynamoDBLocal_lib -jar DynamoDBLocal.jar -inMemory -port "$PORT"
