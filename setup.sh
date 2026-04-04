#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

docker compose up -d
sleep 5

while IFS= read -r model; do
  [[ -z "${model// }" ]] && continue
  echo "Pulling ${model}..."
  docker compose exec -T ollama ollama pull "$model"
done < <(
  node -e "
    const fs = require('fs');
    const j = JSON.parse(fs.readFileSync('config/ollama-models.json', 'utf8'));
    for (const m of j.models) {
      const name = typeof m === 'string' ? m : m.name;
      if (name && String(name).trim()) console.log(String(name).trim());
    }
  "
)

echo "Setup complete!"
