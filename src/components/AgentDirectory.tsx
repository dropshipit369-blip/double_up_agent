import React, { useState } from 'react';
import { AGENTS_TEAM } from '../data/challengeData';
import { getHermesStateDBInfo, HERMES_STATE_DB_PATH } from '../services/agentEngine';
import {
  Terminal,
  Shield,
  Check,
  Copy,
  Wrench,
  Lock,
  Database,
  Server,
  FileCode2,
  Workflow,
} from 'lucide-react';

export const AgentDirectory: React.FC = () => {
  const [selectedAgentId, setSelectedAgentId] = useState<string>('strategist');
  const [copiedConfig, setCopiedConfig] = useState<boolean>(false);
  const [copiedCli, setCopiedCli] = useState<boolean>(false);
  const [activeSubTab, setActiveSubTab] = useState<'agents' | 'state' | 'config'>('agents');

  const selectedAgent = AGENTS_TEAM.find((a) => a.id === selectedAgentId) || AGENTS_TEAM[0];
  const dbInfo = getHermesStateDBInfo();

  const hermesConfigJson = `{
  "$schema": "https://nousresearch.com/hermes/agent.schema.json",
  "framework": "Hermes Agent",
  "organization": "Nous Research",
  "engine": {
    "execution_loop": "react_autonomous",
    "state_backend": "sqlite",
    "state_db_path": "${HERMES_STATE_DB_PATH}",
    "checkpoint_interval": "step",
    "max_iterations_per_turn": 8
  },
  "models": {
    "default_family": "nousresearch/hermes-3",
    "router": "nousresearch-gateway"
  },
  "agents": {
    "cluster_name": "flipmanifest-au",
    "list": [
      {
        "id": "strategist",
        "name": "Strategist",
        "model": "nousresearch/hermes-3-llama-3.1-405b",
        "loop": "ReAct Autonomous Cycle",
        "tools": ["read_file", "write_file", "query_sqlite_state", "dispatch_subagent", "create_checkpoint"]
      },
      {
        "id": "scout",
        "name": "Scout",
        "model": "nousresearch/hermes-3-llama-3.1-70b",
        "loop": "Web Retrieval & Synthesis",
        "tools": ["web_search", "web_scrape", "filter_evidence", "write_scout_memo"]
      },
      {
        "id": "analyst",
        "name": "Analyst",
        "model": "nousresearch/hermes-3-llama-3.1-70b",
        "loop": "Read-Only Gate Evaluation",
        "tools": ["score_risk_matrix", "verify_downside_cap", "enforce_ethics_gate"]
      },
      {
        "id": "chronicle",
        "name": "Chronicle",
        "model": "nousresearch/hermes-3-llama-3.1-8b",
        "loop": "Multi-Format Generation",
        "tools": ["format_listing_copy", "generate_ebay_title", "build_ascii_scoreboard"]
      }
    ]
  }
}`;

  const copyConfig = () => {
    navigator.clipboard.writeText(hermesConfigJson);
    setCopiedConfig(true);
    setTimeout(() => setCopiedConfig(false), 2000);
  };

  const copyCliInit = () => {
    navigator.clipboard.writeText(
      'hermes init --workspace ~/.hermes && hermes run --agent strategist "Start Flip #1. Balance: $10 AUD"'
    );
    setCopiedCli(true);
    setTimeout(() => setCopiedCli(false), 2000);
  };

  return (
    <div className="space-y-5">
      {/* Masthead */}
      <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-[#353F54]">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#9AA5B8]">
            AGENT CLUSTER SPECIFICATION · {HERMES_STATE_DB_PATH}
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#F3F5F8] font-display tracking-tight mt-1">
            4-Agent Arbitrage Cluster &amp; State Ledger
          </h2>
          <p className="text-xs text-[#9AA5B8] mt-1">
            Inspection view for Strategist, Scout, Analyst, and Chronicle tool boundaries and SQLite checkpoints.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={copyCliInit}
            className="manifest-btn-secondary px-3.5 py-2 text-xs font-mono flex items-center gap-1.5 cursor-pointer"
          >
            {copiedCli ? <Check className="w-3.5 h-3.5 text-[#B8F25A]" /> : <Terminal className="w-3.5 h-3.5" />}
            <span>{copiedCli ? 'Copied CLI' : 'Copy CLI Init'}</span>
          </button>

          <button
            type="button"
            onClick={copyConfig}
            className="manifest-btn-ink px-3.5 py-2 text-xs font-mono flex items-center gap-1.5 cursor-pointer"
          >
            {copiedConfig ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedConfig ? 'Copied JSON' : 'Copy Config'}</span>
          </button>
        </div>
      </div>

      {/* Sub Tabs */}
      <div className="flex items-center gap-6 border-b border-[#232936] text-xs">
        <button
          type="button"
          onClick={() => setActiveSubTab('agents')}
          className={`pb-2.5 font-semibold flex items-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
            activeSubTab === 'agents'
              ? 'border-[#353F54] text-[#F3F5F8]'
              : 'border-transparent text-[#7C879B] hover:text-[#F3F5F8]'
          }`}
        >
          <Workflow className="w-3.5 h-3.5" />
          <span>4-Agent Cluster</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('state')}
          className={`pb-2.5 font-semibold flex items-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
            activeSubTab === 'state'
              ? 'border-[#353F54] text-[#F3F5F8]'
              : 'border-transparent text-[#7C879B] hover:text-[#F3F5F8]'
          }`}
        >
          <Database className="w-3.5 h-3.5" />
          <span>SQLite Checkpoints ({dbInfo.checkpoints.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('config')}
          className={`pb-2.5 font-semibold flex items-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
            activeSubTab === 'config'
              ? 'border-[#353F54] text-[#F3F5F8]'
              : 'border-transparent text-[#7C879B] hover:text-[#F3F5F8]'
          }`}
        >
          <FileCode2 className="w-3.5 h-3.5" />
          <span>config/hermes.json</span>
        </button>
      </div>

      {activeSubTab === 'agents' && (
        <div className="space-y-5">
          {/* Agents Selection Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {AGENTS_TEAM.map((agent) => {
              const isSelected = selectedAgentId === agent.id;
              return (
                <button
                  key={agent.id}
                  type="button"
                  onClick={() => setSelectedAgentId(agent.id)}
                  className={`p-4 rounded-[6px] border text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#1A1F2B] border-[#353F54] text-white'
                      : 'bg-[#141821] border-[#232936] text-[#F3F5F8] hover:bg-[#0F1218]'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-mono uppercase mb-2">
                    <span className={isSelected ? 'text-[#FDBA74] font-bold' : 'text-[#B8F25A] font-bold'}>
                      {agent.badge}
                    </span>
                    <span className={isSelected ? 'text-[#98A2B3]' : 'text-[#7C879B]'}>{agent.id}</span>
                  </div>

                  <h3 className="text-sm font-bold mb-0.5">{agent.name}</h3>
                  <p className={`text-xs mb-2 ${isSelected ? 'text-[#D0D5DD]' : 'text-[#9AA5B8]'}`}>
                    {agent.role}
                  </p>

                  <div
                    className={`text-[10px] font-mono p-2 rounded-[4px] border mb-2 truncate ${
                      isSelected
                        ? 'bg-[#1D2026] border-[#343A46] text-[#B8F25A]'
                        : 'bg-[#0F1218] border-[#232936] text-[#B8F25A]'
                    }`}
                  >
                    {agent.hermesModel || agent.model}
                  </div>

                  <p className={`text-[11px] line-clamp-2 ${isSelected ? 'text-[#D0D5DD]' : 'text-[#9AA5B8]'}`}>
                    {agent.summary}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Selected Agent Dossier */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-8 manifest-sheet p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#232936] pb-3">
                <div>
                  <h4 className="text-sm font-bold text-[#F3F5F8]">
                    Agent: {selectedAgent.name}
                  </h4>
                  <p className="text-[11px] font-mono text-[#7C879B]">
                    workspaces/{selectedAgent.id}/SOUL.md · Loop: {selectedAgent.hermesLoop}
                  </p>
                </div>
                <span className="text-[11px] font-mono text-[#B8F25A] font-semibold">
                  {selectedAgent.hermesModel || selectedAgent.model}
                </span>
              </div>

              <div className="space-y-3 text-xs">
                <div className="p-3.5 rounded-[6px] bg-[#0F1218] border border-[#232936]">
                  <span className="text-[#7C879B] font-mono uppercase text-[10px] block mb-1">
                    System Directive
                  </span>
                  <p className="text-[#F3F5F8] italic leading-relaxed">
                    &ldquo;{selectedAgent.soulExcerpt}&rdquo;
                  </p>
                </div>

                <div className="p-3.5 rounded-[6px] bg-[#0F1218] border border-[#232936]">
                  <span className="text-[#7C879B] font-mono uppercase text-[10px] block mb-1">
                    Role Responsibilities
                  </span>
                  <p className="text-[#9AA5B8] leading-relaxed">{selectedAgent.summary}</p>
                </div>
              </div>

              <div className="pt-1">
                <div className="text-[11px] font-mono uppercase tracking-wider text-[#9AA5B8] font-semibold mb-2 flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-[#B8F25A]" />
                  <span>Function Calling &amp; Tool Boundaries</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3.5 rounded-[6px] bg-[#B8F25A]/10 border border-[#B8F25A]/30">
                    <span className="text-[#B8F25A] font-mono text-[10px] font-bold flex items-center gap-1 mb-2">
                      <Wrench className="w-3 h-3" /> BOUND TOOLS (CALLABLE)
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedAgent.allowedTools.map((t) => (
                        <code
                          key={t}
                          className="px-2 py-0.5 rounded-[4px] bg-[#141821] text-[#B8F25A] font-mono text-[11px] border border-[#B8F25A]/30"
                        >
                          {t}()
                        </code>
                      ))}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-[6px] bg-[#261414] border border-[#F26C60]/40">
                    <span className="text-[#F26C60] font-mono text-[10px] font-bold flex items-center gap-1 mb-2">
                      <Lock className="w-3 h-3" /> RESTRICTED (BLOCKED)
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedAgent.deniedTools.map((t) => (
                        <code
                          key={t}
                          className="px-2 py-0.5 rounded-[4px] bg-[#141821] text-[#FBD0CC] font-mono text-[11px] border border-[#F26C60]/40"
                        >
                          {t}
                        </code>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-4 manifest-tray p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-[#232936] pb-2">
                <h4 className="text-xs font-bold text-[#F3F5F8] flex items-center gap-1.5">
                  <Server className="w-3.5 h-3.5 text-[#F3F5F8]" />
                  <span>Engine Specs</span>
                </h4>
                <span className="text-[10px] font-mono font-bold text-[#B8F25A]">ACTIVE</span>
              </div>

              <div className="divide-y divide-[#232936] text-xs font-mono">
                <div className="py-2 flex justify-between gap-2">
                  <span className="text-[#7C879B]">Framework</span>
                  <span className="text-[#F3F5F8] font-medium">Nous Hermes</span>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <span className="text-[#7C879B]">State DB</span>
                  <span className="text-[#B8F25A] truncate max-w-[140px]" title={HERMES_STATE_DB_PATH}>
                    {HERMES_STATE_DB_PATH}
                  </span>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <span className="text-[#7C879B]">Loop</span>
                  <span className="text-[#F3F5F8]">ReAct Autonomous</span>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <span className="text-[#7C879B]">Max Steps</span>
                  <span className="text-[#F3F5F8]">8 / turn</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeSubTab === 'state' && (
        <div className="manifest-sheet p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#232936] pb-3">
            <div>
              <h3 className="text-sm font-bold text-[#F3F5F8]">
                SQLite State Database: {HERMES_STATE_DB_PATH}
              </h3>
              <p className="text-xs text-[#9AA5B8]">
                Checkpointed flip transitions recorded by the execution loop.
              </p>
            </div>
            <span className="text-[11px] font-mono text-[#7C879B]">
              Table: hermes_flip_checkpoints
            </span>
          </div>

          <div className="overflow-x-auto border border-[#232936] rounded-[6px]">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#0F1218] text-[#7C879B] font-mono uppercase text-[10px] border-b border-[#232936]">
                <tr>
                  <th className="p-3">Flip</th>
                  <th className="p-3">Play</th>
                  <th className="p-3">Balance Range</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Checkpoint Hash</th>
                  <th className="p-3 text-center">Synced</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#232936] font-mono">
                {dbInfo.checkpoints.map((cp) => (
                  <tr key={cp.flipNumber} className="hover:bg-[#0F1218]">
                    <td className="p-3 font-bold text-[#F3F5F8]">Flip #{cp.flipNumber}</td>
                    <td className="p-3 font-sans text-[#F3F5F8]">{cp.playTitle}</td>
                    <td className="p-3 text-[#B8F25A] tabular-nums">
                      ${cp.balanceBefore} → {cp.balanceAfter ? '$' + cp.balanceAfter : 'Target 2x'}
                    </td>
                    <td className="p-3 text-[10px] font-bold">
                      <span className={cp.result === 'SUCCESS' ? 'text-[#B8F25A]' : 'text-[#F0B45A]'}>
                        {cp.result}
                      </span>
                    </td>
                    <td className="p-3 text-[#7C879B] text-[11px]">{cp.checkpointHash}</td>
                    <td className="p-3 text-center text-[#B8F25A]">
                      <span className="inline-flex items-center gap-1 text-[11px]">
                        <Check className="w-3.5 h-3.5" /> Yes
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeSubTab === 'config' && (
        <div className="manifest-sheet p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-[#232936] pb-2">
            <span className="font-mono text-[#F3F5F8] uppercase font-semibold text-xs">
              config/hermes.json
            </span>
            <button
              type="button"
              onClick={copyConfig}
              className="manifest-btn-secondary px-2.5 py-1 text-xs flex items-center gap-1.5 font-mono cursor-pointer"
            >
              {copiedConfig ? <Check className="w-3.5 h-3.5 text-[#B8F25A]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedConfig ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
          <pre className="text-xs font-mono text-[#F3F5F8] bg-[#0F1218] p-4 rounded-[6px] border border-[#232936] overflow-x-auto max-h-96">
            {hermesConfigJson}
          </pre>
        </div>
      )}
    </div>
  );
};
