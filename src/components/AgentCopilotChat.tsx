import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Send,
  ExternalLink,
  Mic,
  Loader2,
  Check,
  PhoneOff,
  X,
  ArrowUpRight,
} from 'lucide-react';
import { LearningLoopState } from '../types';
import { soundEngine } from '../services/soundEngine';

interface Message {
  id: string;
  sender: 'agent' | 'user';
  text: string;
  timestamp: string;
  modelUsed?: string;
  isError?: boolean;
  actions?: Array<{
    type: string;
    label: string;
    params?: any;
    executed?: boolean;
  }>;
  grounding?: {
    queries?: string[];
    sources?: Array<{ title: string; uri: string }>;
  };
}

interface AgentCopilotChatProps {
  isOpen: boolean;
  onClose: () => void;
  currentBalance: number;
  currentFlip: number;
  targetBalance: number;
  activePlayTitle: string;
  completedSteps: number[];
  learningLoop?: LearningLoopState;
  onOpenTrafficRoom: (channel?: string) => void;
  onRunCycle: (flipNum?: number, balance?: number) => void;
  onOpenPdf: () => void;
  onNavigateTab: (tab: string) => void;
  onCompleteStep: (stepId: number, notes?: string) => void;
  onSelectOpportunity?: (oppId: number) => void;
  onSimulateOutcome?: (entry: any) => void;
}

function float32ToPcm16Base64(float32: Float32Array): string {
  const pcm16 = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i++) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  const bytes = new Uint8Array(pcm16.buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function pcm16Base64ToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const pcm16 = new Int16Array(bytes.buffer);
  const float32 = new Float32Array(pcm16.length);
  for (let i = 0; i < pcm16.length; i++) {
    float32[i] = pcm16[i] / 32768.0;
  }
  return float32;
}

export const AgentCopilotChat: React.FC<AgentCopilotChatProps> = ({
  isOpen,
  onClose,
  currentBalance,
  currentFlip,
  targetBalance,
  activePlayTitle,
  completedSteps,
  learningLoop,
  onOpenTrafficRoom,
  onRunCycle,
  onOpenPdf,
  onNavigateTab,
  onCompleteStep,
  onSelectOpportunity,
  onSimulateOutcome,
}) => {
  const [inputMessage, setInputMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [modelTier, setModelTier] = useState<'general' | 'fast'>('general');
  const [useWebSearch, setUseWebSearch] = useState<boolean>(false);
  const [lastExecutedAction, setLastExecutedAction] = useState<string | null>(null);

  const [isLiveVoiceActive, setIsLiveVoiceActive] = useState(false);
  const [liveStatusText, setLiveStatusText] = useState<string>('');
  const [liveTranscript, setLiveTranscript] = useState<string>('');
  const liveHasErrorRef = useRef<boolean>(false);

  const liveWsRef = useRef<WebSocket | null>(null);
  const inputAudioCtxRef = useRef<AudioContext | null>(null);
  const outputAudioCtxRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'greeting-super',
      sender: 'agent',
      text: `Ready for Double #${currentFlip} ($${currentBalance} → $${targetBalance} AUD).\n\nAsk me to scan Australian retail clearance deals, verify eBay.com.au & Australia Post net fees, open the local Supplier Map, or start a real-time Voice session while sourcing in-store.`,
      timestamp: 'Ready',
      actions: [
        {
          type: 'navigateTab',
          label: 'Open Supplier Map',
          params: { tab: 'map' },
        },
        {
          type: 'completePlanStep',
          label: 'Mark Step 2 Complete',
          params: { stepId: 2 },
        },
      ],
    },
  ]);

  useEffect(() => {
    setMessages((prev) =>
      prev.length === 1 && prev[0].id === 'greeting-super'
        ? [
            {
              ...prev[0],
              text: `Ready for Double #${currentFlip} ($${currentBalance} → $${targetBalance} AUD).\n\nAsk me to scan Australian retail clearance deals, verify eBay.com.au & Australia Post net fees, open the local Supplier Map, or start a real-time Voice session while sourcing in-store.`,
            },
          ]
        : prev
    );
  }, [currentFlip, currentBalance, targetBalance]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  useEffect(() => {
    return () => {
      stopLiveVoiceSession();
    };
  }, []);

  const stopLiveVoiceSession = (preserveStatus = false) => {
    if (liveWsRef.current) {
      try {
        liveWsRef.current.close();
      } catch {
        // Ignore
      }
      liveWsRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    if (inputAudioCtxRef.current) {
      inputAudioCtxRef.current.close().catch(() => {});
      inputAudioCtxRef.current = null;
    }
    if (outputAudioCtxRef.current) {
      outputAudioCtxRef.current.close().catch(() => {});
      outputAudioCtxRef.current = null;
    }
    nextStartTimeRef.current = 0;
    setIsLiveVoiceActive(false);
    if (!preserveStatus) {
      setLiveStatusText('');
    }
  };

  const schedule24kAudioChunk = (base64Pcm: string) => {
    const outCtx = outputAudioCtxRef.current;
    if (!outCtx) return;
    try {
      const float32 = pcm16Base64ToFloat32(base64Pcm);
      const audioBuffer = outCtx.createBuffer(1, float32.length, 24000);
      audioBuffer.getChannelData(0).set(float32);

      const source = outCtx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(outCtx.destination);

      const now = outCtx.currentTime;
      const startAt = Math.max(now, nextStartTimeRef.current);
      source.start(startAt);
      nextStartTimeRef.current = startAt + audioBuffer.duration;
    } catch {
      // Ignore audio scheduling error
    }
  };

  const toggleLiveVoiceSession = async () => {
    soundEngine.playMechanicalClick();
    if (isLiveVoiceActive) {
      stopLiveVoiceSession();
      return;
    }

    liveHasErrorRef.current = false;
    setLiveStatusText('Connecting to Live Voice...');
    try {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/live`);
      liveWsRef.current = ws;

      const outCtx = new AudioContext({ sampleRate: 24000 });
      outputAudioCtxRef.current = outCtx;
      nextStartTimeRef.current = outCtx.currentTime;

      ws.onopen = async () => {
        setIsLiveVoiceActive(true);
        setLiveStatusText('Voice session active · Speak naturally');
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          mediaStreamRef.current = stream;
          const inCtx = new AudioContext({ sampleRate: 16000 });
          inputAudioCtxRef.current = inCtx;

          const source = inCtx.createMediaStreamSource(stream);
          const processor = inCtx.createScriptProcessor(4096, 1, 1);
          source.connect(processor);
          processor.connect(inCtx.destination);

          processor.onaudioprocess = (e) => {
            if (liveWsRef.current && liveWsRef.current.readyState === WebSocket.OPEN) {
              const channelData = e.inputBuffer.getChannelData(0);
              const base64Audio = float32ToPcm16Base64(channelData);
              liveWsRef.current.send(JSON.stringify({ audio: base64Audio }));
            }
          };
        } catch {
          setLiveStatusText('Connected (Microphone permission needed)');
        }
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.audio) {
            schedule24kAudioChunk(msg.audio);
          }
          if (msg.outputTranscript) {
            setLiveTranscript((prev) => `${prev} ${msg.outputTranscript}`.trim().slice(-240));
          }
          if (msg.interrupted) {
            nextStartTimeRef.current = outputAudioCtxRef.current?.currentTime || 0;
          }
          if (msg.error) {
            liveHasErrorRef.current = true;
            setLiveStatusText(msg.error);
          }
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onclose = () => {
        stopLiveVoiceSession(liveHasErrorRef.current);
      };
    } catch {
      stopLiveVoiceSession();
    }
  };

  const executeAgentAction = (action: { type: string; label: string; params?: any }) => {
    const { type, params = {}, label } = action;
    setLastExecutedAction(label);
    setTimeout(() => setLastExecutedAction(null), 3500);

    switch (type) {
      case 'completePlanStep':
        if (params.stepId) onCompleteStep(Number(params.stepId), params.notes);
        break;
      case 'openTrafficMission':
        onOpenTrafficRoom(params.channel || 'ebay');
        break;
      case 'navigateTab':
        if (params.tab) onNavigateTab(params.tab);
        break;
      case 'runResearchCycle':
        onRunCycle(params.flipNumber || currentFlip, params.balance || currentBalance);
        break;
      case 'exportStrategyPdf':
        onOpenPdf();
        break;
      case 'selectOpportunity':
        if (params.oppId && onSelectOpportunity) onSelectOpportunity(Number(params.oppId));
        break;
      case 'simulateLearningOutcome':
        if (onSimulateOutcome && params.result) {
          onSimulateOutcome({
            flipNumber: currentFlip + 10,
            day: currentFlip,
            balanceBefore: currentBalance,
            balanceAfter:
              params.result === 'SUCCESS'
                ? params.balanceAfter || currentBalance * 2
                : currentBalance,
            targetBalance: currentBalance * 2,
            playTitle: params.playTitle || activePlayTitle,
            playCategory: params.playCategory || 'Retail Clearance to eBay',
            result: params.result,
            timeTakenHours: 3.0,
            contentPosted: true,
            notes: params.notes || `Simulated ${params.result} outcome via Copilot.`,
          });
        }
        break;
      default:
        break;
    }
  };

  const handleSendMessage = async (customText?: string) => {
    const textToSend = (customText !== undefined ? customText : inputMessage).trim();
    if (!textToSend || isLoading) return;

    soundEngine.playMechanicalClick();

    const userMsg: Message = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: textToSend,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    if (customText === undefined) setInputMessage('');
    setIsLoading(true);

    try {
      const response = await fetch('/api/agent/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: textToSend,
          modelTier,
          useWebSearch,
          conversationHistory: messages
            .filter((m) => !m.isError)
            .slice(-10)
            .map((m) => ({
              sender: m.sender,
              text: m.text,
            })),
          appContext: {
            currentBalance,
            currentFlip,
            targetBalance,
            activePlayTitle,
            completedSteps,
            learningLoop: learningLoop
              ? {
                  totalFlips: learningLoop.totalFlips,
                  overallWinRate: learningLoop.overallWinRate,
                  recommendedArchetype: learningLoop.recommendedArchetype,
                }
              : undefined,
          },
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            sender: 'agent',
            isError: true,
            text:
              data?.error ||
              `Ask Gemini is temporarily unavailable (${response.status}). Check your Gemini API key or quota in Settings > Secrets.`,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
        return;
      }

      const returnedActions = Array.isArray(data.actions) ? data.actions : [];

      returnedActions.forEach((act: any) => {
        executeAgentAction(act);
        act.executed = true;
      });

      const agentMsg: Message = {
        id: `agent-${Date.now()}`,
        sender: 'agent',
        text: data.text || 'Action completed.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        modelUsed: data.modelUsed || modelTier,
        actions: returnedActions,
        grounding: data.grounding,
      };

      setMessages((prev) => [...prev, agentMsg]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          sender: 'agent',
          isError: true,
          text: `Could not reach the server for "${textToSend}". Try again or open the Supplier Map directly.`,
          timestamp: 'Just now',
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.aside
          id="agent-copilot-dock"
          data-tour-id="superuser-dock"
          aria-label="Arbitrage Copilot Drawer"
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '100%' }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="fixed top-14 right-0 bottom-0 z-40 w-full max-w-md bg-[#141821] border-l border-[#232936] flex flex-col shadow-xl"
        >
          {/* Drawer Header */}
          <div className="px-5 py-4 border-b border-[#232936] flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#F3F5F8] font-display">
                Arbitrage Copilot
              </h3>
              <div className="text-xs text-[#7C879B] font-mono tabular-nums">
                Double #{currentFlip} · ${currentBalance} → ${targetBalance} AUD
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleLiveVoiceSession}
                className={`px-3 py-1.5 text-xs font-semibold rounded-sm border flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  isLiveVoiceActive
                    ? 'bg-[#B8F25A] text-[#0A0C10] border-[#B8F25A]'
                    : 'bg-[#141821] text-[#F3F5F8] border-[#232936] hover:border-[#353F54]'
                }`}
              >
                {isLiveVoiceActive ? (
                  <>
                    <PhoneOff className="w-3.5 h-3.5" />
                    <span>End Voice</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-3.5 h-3.5" />
                    <span>Voice</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close Copilot Drawer"
                className="p-1.5 text-[#7C879B] hover:text-[#F3F5F8] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Live Voice Status Strip */}
          {(isLiveVoiceActive || liveStatusText) && (
            <div className="px-5 py-2.5 bg-[#0F1218] border-b border-[#232936] text-xs space-y-1">
              <div className="font-mono font-semibold text-[#B8F25A]">
                {liveStatusText}
              </div>
              {liveTranscript && (
                <p className="text-[#9AA5B8] italic">{liveTranscript}</p>
              )}
            </div>
          )}

          {lastExecutedAction && (
            <div className="px-5 py-2 bg-[#B8F25A]/12 border-b border-[#B8F25A]/30 text-xs text-[#B8F25A] font-medium flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5" />
              <span>{lastExecutedAction}</span>
            </div>
          )}

          {/* Message Stream */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-[#0A0C10]">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.sender === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[90%] p-3.5 text-xs leading-relaxed whitespace-pre-wrap ${
                    msg.sender === 'user'
                      ? 'bg-[#B8F25A] text-[#0A0C10]'
                      : 'bg-[#141821] border border-[#232936] text-[#F3F5F8]'
                  }`}
                >
                  <div>{msg.text}</div>

                  {msg.actions && msg.actions.length > 0 && (
                    <div className="mt-3 pt-2.5 border-t border-[#1E2430] flex flex-wrap gap-2">
                      {msg.actions.map((act, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => executeAgentAction(act)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-[#0A0C10] hover:bg-[#1A1F2B] text-[#F3F5F8] border border-[#232936] cursor-pointer"
                        >
                          <span>{act.label}</span>
                          <ArrowUpRight className="w-3 h-3" />
                        </button>
                      ))}
                    </div>
                  )}

                  {msg.grounding?.sources && msg.grounding.sources.length > 0 && (
                    <div className="mt-2.5 pt-2 border-t border-[#1E2430] space-y-1">
                      <div className="text-[11px] text-[#7C879B]">Sources:</div>
                      {msg.grounding.sources.map((src, i) => (
                        <a
                          key={i}
                          href={src.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1 text-[11px] text-[#7EB4FF] hover:underline truncate"
                        >
                          <ExternalLink className="w-3 h-3 shrink-0" />
                          <span className="truncate">{src.title}</span>
                        </a>
                      ))}
                    </div>
                  )}
                </div>
                <span className="text-[10px] font-mono text-[#7C879B] mt-1">
                  {msg.timestamp}
                  {msg.modelUsed ? ` · ${msg.modelUsed}` : ''}
                </span>
              </div>
            ))}

            {isLoading && (
              <div className="flex items-center gap-2 text-xs text-[#9AA5B8] font-mono">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#B8F25A]" />
                <span>Searching Australian deals & comps...</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Quick Prompts & Composer */}
          <div className="p-4 bg-[#141821] border-t border-[#232936] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    handleSendMessage(
                      `Calculate exact eBay.com.au fees and AusPost profit for Double #${currentFlip}`
                    )
                  }
                  className="px-2 py-1 text-[11px] bg-[#0A0C10] hover:bg-[#1A1F2B] text-[#F3F5F8] border border-[#232936] whitespace-nowrap cursor-pointer"
                >
                  Check AU Fees
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleSendMessage('Find nearby Australian clearance & bin stores on the map')
                  }
                  className="px-2 py-1 text-[11px] bg-[#0A0C10] hover:bg-[#1A1F2B] text-[#F3F5F8] border border-[#232936] whitespace-nowrap cursor-pointer"
                >
                  Nearby Wholesalers
                </button>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playMechanicalClick();
                    setUseWebSearch((prev) => !prev);
                  }}
                  aria-pressed={useWebSearch}
                  title="Toggle Google Search Grounding for live web queries"
                  className={`px-2 py-1 text-[11px] font-mono border cursor-pointer whitespace-nowrap transition-colors ${
                    useWebSearch
                      ? 'bg-[#B8F25A]/12 border-[#B8F25A] text-[#B8F25A] font-semibold'
                      : 'bg-[#0F1218] border-[#232936] text-[#7C879B] hover:text-[#F3F5F8]'
                  }`}
                >
                  Web: {useWebSearch ? 'On' : 'Off'}
                </button>
                <select
                  aria-label="Select Gemini Model Tier"
                  value={modelTier}
                  onChange={(e) => setModelTier(e.target.value as 'general' | 'fast')}
                  className="text-[11px] font-mono text-[#9AA5B8] bg-[#0F1218] border border-[#232936] px-2 py-1 focus:outline-none cursor-pointer shrink-0"
                >
                  <option value="general">Hydrogen</option>
                  <option value="fast">Flash-Lite</option>
                </select>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendMessage();
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                placeholder="Ask about AU clearance deals, SKUs, or eBay comps..."
                aria-label="Ask Arbitrage Copilot"
                className="flex-1 px-3 py-2 text-xs bg-[#0F1218] border border-[#232936] text-[#F3F5F8] placeholder:text-[#7C879B] focus:outline-none focus:border-[#353F54]"
              />
              <button
                type="submit"
                disabled={!inputMessage.trim() || isLoading}
                className="px-3.5 py-2 text-xs font-semibold manifest-btn-primary rounded-sm disabled:opacity-50 flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send</span>
              </button>
            </form>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
};
