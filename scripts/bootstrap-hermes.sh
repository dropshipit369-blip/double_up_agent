#!/usr/bin/env bash
set -euo pipefail

echo "=================================================="
echo "  THE DOUBLING PROJECT — Hermes Agent Setup       "
echo "  Nous Research Autonomous Agent Architecture    "
echo "  $10 → $10,000 | 10 Flips | 10 Days             "
echo "=================================================="
echo ""

echo "[1/5] Initializing Hermes workspace environment..."
# Running Hermes CLI initialization command
if command -v hermes &> /dev/null; then
  hermes init --workspace ~/.hermes
else
  echo "Setting up local ~/.hermes workspace directory structure..."
  mkdir -p ~/.hermes/{workspaces,checkpoints,logs}
fi

echo "[2/5] Initializing Hermes SQLite state database (~/.hermes/state.db)..."
if command -v sqlite3 &> /dev/null; then
  sqlite3 ~/.hermes/state.db <<'EOF'
CREATE TABLE IF NOT EXISTS hermes_sessions (
  id TEXT PRIMARY KEY,
  cluster_name TEXT,
  current_flip INTEGER,
  balance REAL,
  target REAL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hermes_execution_traces (
  id TEXT PRIMARY KEY,
  session_id TEXT,
  agent_id TEXT,
  step_number INTEGER,
  thought TEXT,
  action TEXT,
  action_input TEXT,
  observation TEXT,
  timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hermes_flip_checkpoints (
  flip_number INTEGER PRIMARY KEY,
  balance_before REAL,
  balance_after REAL,
  play_title TEXT,
  result TEXT,
  checkpoint_hash TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
EOF
  echo "✓ SQLite schema initialized at ~/.hermes/state.db"
else
  echo "✓ ~/.hermes/ directory ready for SQLite storage"
fi

echo "[3/5] Linking Hermes agent configuration..."
cp ./config/hermes.json ~/.hermes/hermes.json

echo "[4/5] Syncing agent SOUL and prompt files into Hermes memory..."
mkdir -p ~/.hermes/workspaces/{strategist,scout,analyst,chronicle}
cp -R ./workspaces/* ~/.hermes/workspaces/

echo "[5/5] Hermes 4-Agent Cluster is ready."
echo ""
echo "=================================================="
echo "  HERMES SETUP COMPLETE"
echo "  Architecture: Hermes Agent (Nous Research)"
echo "  State DB: ~/.hermes/state.db"
echo "  Primary Model: nousresearch/hermes-3-llama-3.1-405b"
echo "  Run cycle:"
echo "    hermes run --agent strategist \"Start Flip #1\""
echo "=================================================="
