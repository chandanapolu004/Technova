import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  BookmarkPlus,
  Check,
  FileText,
  Image as ImageIcon,
  Loader2,
  Mic,
  MicOff,
  Paperclip,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { apiFetch, fileToBase64, formatINR, withAuthTokenUrl } from '../lib/api.ts';
import { MarkdownText } from '../components/MarkdownText.tsx';
import type { ChatMessageRecord, PageId, SuggestedPlan } from '../types.ts';

interface AssistantPageProps {
  isAuthenticated: boolean;
  onNavigate: (page: PageId, prefill?: { destination?: string }) => void;
  onPlanSaved?: () => void;
}

const STARTER_PROMPTS = [
  'Suggest a 4-day beach trip in India under ₹25,000 for 2 people',
  'Plan a relaxed family weekend in Jaipur with food recommendations',
  'Best mountains to visit in May under ₹35,000 from Bengaluru',
  'Compare Goa and Kerala for a 5-day first-time coastal trip',
];

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

function getSpeechConstructor(): (new () => SpeechRecognitionInstance) | null {
  const w = window as unknown as Record<string, unknown>;
  const ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  return typeof ctor === 'function' ? (ctor as new () => SpeechRecognitionInstance) : null;
}

export function AssistantPage({ isAuthenticated, onNavigate, onPlanSaved }: AssistantPageProps) {
  const [messages, setMessages] = useState<ChatMessageRecord[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [followUps, setFollowUps] = useState<string[]>(STARTER_PROMPTS.slice(0, 3));
  const [error, setError] = useState('');
  const [savedMsgIds, setSavedMsgIds] = useState<string[]>([]);
  const [listening, setListening] = useState(false);
  const [speechSupported] = useState(() => getSpeechConstructor() !== null);
  const [pendingFile, setPendingFile] = useState<{
    name: string;
    mimeType: string;
    base64Data: string;
    kind: 'image' | 'document';
    previewUrl?: string;
  } | null>(null);

  const bottomRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  useEffect(() => {
    if (!isAuthenticated) {
      setMessages([]);
      return;
    }
    setLoadingHistory(true);
    apiFetch<{ messages: ChatMessageRecord[] }>('/api/chat')
      .then((res) => setMessages(res.messages))
      .catch(() => {
        // non-blocking
      })
      .finally(() => setLoadingHistory(false));
  }, [isAuthenticated]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'text/plain', 'text/markdown'];
    if (!allowed.includes(file.type)) {
      setError('Supported uploads: JPG, PNG, WebP images, PDF documents, or TXT files.');
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      setError('Please upload a file smaller than 6 MB.');
      return;
    }
    setError('');
    try {
      const base64Data = await fileToBase64(file);
      const isImg = file.type.startsWith('image/');
      setPendingFile({
        name: file.name,
        mimeType: file.type,
        base64Data,
        kind: isImg ? 'image' : 'document',
        previewUrl: isImg ? URL.createObjectURL(file) : undefined,
      });
    } catch {
      setError('Could not read the selected file.');
    }
  };

  const toggleMic = () => {
    if (!speechSupported) return;
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const Ctor = getSpeechConstructor();
    if (!Ctor) return;
    const rec = new Ctor();
    rec.lang = 'en-IN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (ev) => {
      const transcript = ev.results?.[0]?.[0]?.transcript || '';
      if (transcript) {
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const sendMessage = async (textToSend: string) => {
    if (!isAuthenticated) {
      onNavigate('auth');
      return;
    }
    const trimmed = textToSend.trim();
    if (!trimmed && !pendingFile) return;

    setError('');
    setSending(true);
    const attached = pendingFile;
    setInput('');
    setPendingFile(null);

    try {
      const res = await apiFetch<{
        userMessage: ChatMessageRecord;
        assistantMessage: ChatMessageRecord;
        followUpSuggestions: string[];
      }>('/api/ai/chat', {
        method: 'POST',
        body: JSON.stringify({
          message: trimmed,
          attachment: attached
            ? {
                name: attached.name,
                mimeType: attached.mimeType,
                base64Data: attached.base64Data,
                kind: attached.kind,
              }
            : undefined,
        }),
      });
      setMessages((prev) => [...prev, res.userMessage, res.assistantMessage]);
      if (res.followUpSuggestions?.length) {
        setFollowUps(res.followUpSuggestions);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send message.');
      setInput(trimmed);
      if (attached) setPendingFile(attached);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  const handleClearHistory = async () => {
    if (!isAuthenticated) return;
    try {
      await apiFetch('/api/chat', { method: 'DELETE' });
      setMessages([]);
      setFollowUps(STARTER_PROMPTS.slice(0, 3));
    } catch {
      setError('Could not clear chat history.');
    }
  };

  const handleSaveSuggestedPlan = async (msgId: string, plan: SuggestedPlan) => {
    if (!isAuthenticated) {
      onNavigate('auth');
      return;
    }
    try {
      const start = new Date();
      start.setDate(start.getDate() + 21);
      const end = new Date(start);
      end.setDate(end.getDate() + Math.max(1, plan.daysCount - 1));

      await apiFetch('/api/trips', {
        method: 'POST',
        body: JSON.stringify({
          title: plan.title,
          origin: plan.origin || 'Bengaluru',
          destination: plan.destination,
          startDate: start.toISOString().split('T')[0],
          endDate: end.toISOString().split('T')[0],
          travellers: plan.travellers || 2,
          budgetInr: plan.estimatedBudgetInr || 30000,
          notes: `${plan.summary}\nHighlights: ${plan.highlights.join(', ')}`,
          status: 'Planning',
        }),
      });
      setSavedMsgIds((prev) => [...prev, msgId]);
      onPlanSaved?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save plan.');
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-5 sm:px-8 py-8 animate-fade-up flex flex-col h-[calc(100vh-140px)] min-h-[600px]">
      {/* Header */}
      <div className="pb-4 border-b border-slate-200 flex items-center justify-between gap-4 shrink-0">
        <div>
          <p className="text-xs font-medium text-teal-700">AI Travel Assistant</p>
          <h1 className="font-display font-bold text-2xl text-slate-900 tracking-tight">
            Plan trips in conversation
          </h1>
        </div>
        {isAuthenticated && messages.length > 0 && (
          <button
            type="button"
            onClick={handleClearHistory}
            className="px-3.5 py-2 rounded-xl border border-slate-200 hover:border-red-200 hover:text-red-700 text-xs font-medium text-slate-600 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear Chat
          </button>
        )}
      </div>

      {/* Messages area */}
      <div className="flex-1 overflow-y-auto py-6 space-y-5 pr-1">
        {!isAuthenticated ? (
          <div className="max-w-lg mx-auto my-8 p-8 rounded-3xl bg-sky-50 border border-sky-100 text-center space-y-4">
            <h2 className="font-display font-bold text-xl text-slate-900">
              Sign in to chat with TripMate AI
            </h2>
            <p className="text-sm text-slate-600">
              Your private conversations, uploaded travel documents, and saved AI trip plans stay linked to your account.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('auth')}
              className="px-6 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold cursor-pointer"
            >
              Sign In / Get Started
            </button>
          </div>
        ) : loadingHistory ? (
          <div className="space-y-3">
            <div className="h-16 w-2/3 rounded-2xl bg-slate-100 animate-pulse" />
            <div className="h-24 w-3/4 rounded-2xl bg-slate-100 animate-pulse" />
          </div>
        ) : messages.length === 0 ? (
          <div className="py-6 space-y-6">
            <div className="max-w-xl">
              <h2 className="font-display font-semibold text-xl text-slate-900">
                Where are you thinking of going next?
              </h2>
              <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                Ask about destinations, INR trip budgets, day-by-day itineraries, food recommendations, or upload a travel brochure, ticket PDF, or photo.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-2xl">
              {STARTER_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => sendMessage(q)}
                  className="text-left p-4 rounded-2xl bg-white border border-slate-200 hover:border-sky-300 hover:bg-sky-50/40 text-sm text-slate-700 transition-colors cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            const isUser = msg.role === 'user';
            const alreadySaved = savedMsgIds.includes(msg.id);
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] sm:max-w-[78%] rounded-2xl px-5 py-3.5 ${
                    isUser
                      ? 'bg-sky-600 text-white rounded-br-md'
                      : 'bg-slate-50 border border-slate-200 text-slate-800 rounded-bl-md'
                  }`}
                >
                  {msg.attachment && (
                    <div className={`mb-2.5 p-2 rounded-xl text-xs flex items-center gap-2 ${isUser ? 'bg-sky-700/60 text-sky-50' : 'bg-white border border-slate-200 text-slate-700'}`}>
                      {msg.attachment.kind === 'image' ? (
                        <img
                          src={withAuthTokenUrl(msg.attachment.url)}
                          alt={msg.attachment.name}
                          referrerPolicy="no-referrer"
                          className="w-12 h-12 rounded-lg object-cover shrink-0"
                        />
                      ) : (
                        <FileText className="w-4 h-4 shrink-0" />
                      )}
                      <span className="truncate">{msg.attachment.name}</span>
                    </div>
                  )}

                  {isUser ? (
                    <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                  ) : (
                    <MarkdownText content={msg.content} />
                  )}

                  {!isUser && msg.suggestedPlan && (
                    <div className="mt-4 pt-3.5 border-t border-slate-200 bg-white rounded-xl p-4 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-medium text-teal-700">Suggested Trip Plan</p>
                          <p className="font-display font-semibold text-sm text-slate-900">
                            {msg.suggestedPlan.title}
                          </p>
                        </div>
                        <span className="font-mono text-xs font-semibold text-sky-700 tabular-nums">
                          Est. {formatINR(msg.suggestedPlan.estimatedBudgetInr)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">
                        {msg.suggestedPlan.destination} · {msg.suggestedPlan.daysCount} days ·{' '}
                        {msg.suggestedPlan.travellers} traveller{msg.suggestedPlan.travellers > 1 ? 's' : ''}
                      </p>
                      <p className="text-xs text-slate-700">{msg.suggestedPlan.summary}</p>
                      {msg.suggestedPlan.highlights?.length > 0 && (
                        <ul className="list-disc pl-4 text-xs text-slate-600 space-y-0.5">
                          {msg.suggestedPlan.highlights.map((h, i) => (
                            <li key={i}>{h}</li>
                          ))}
                        </ul>
                      )}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          disabled={alreadySaved}
                          onClick={() => handleSaveSuggestedPlan(msg.id, msg.suggestedPlan!)}
                          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                            alreadySaved
                              ? 'bg-teal-50 text-teal-800 border border-teal-200'
                              : 'bg-sky-600 hover:bg-sky-700 text-white'
                          }`}
                        >
                          {alreadySaved ? <Check className="w-3.5 h-3.5" /> : <BookmarkPlus className="w-3.5 h-3.5" />}
                          {alreadySaved ? 'Saved to My Trips' : 'Save Plan to My Trips'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onNavigate('map', { destination: msg.suggestedPlan!.destination })}
                          className="text-xs font-semibold text-sky-700 hover:underline px-2 py-1 cursor-pointer"
                        >
                          View on Map
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}

        {sending && (
          <div className="flex items-start">
            <div className="px-5 py-3.5 rounded-2xl rounded-bl-md bg-slate-50 border border-slate-200 text-sm text-slate-600 flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-sky-600" />
              Thinking through your travel options…
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Error & follow-up chips */}
      <div className="shrink-0 space-y-2.5 pt-2">
        {error && (
          <div className="px-4 py-2.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs">
            {error}
          </div>
        )}

        {isAuthenticated && messages.length > 0 && followUps.length > 0 && !sending && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {followUps.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => sendMessage(f)}
                className="px-3 py-1.5 rounded-lg border border-sky-200 bg-sky-50/70 hover:bg-sky-100 text-sky-800 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
              >
                {f}
              </button>
            ))}
          </div>
        )}

        {pendingFile && (
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-teal-50 border border-teal-200 text-xs text-teal-900">
            {pendingFile.kind === 'image' ? <ImageIcon className="w-3.5 h-3.5" /> : <FileText className="w-3.5 h-3.5" />}
            <span className="max-w-[200px] truncate">{pendingFile.name}</span>
            <button
              type="button"
              onClick={() => setPendingFile(null)}
              className="text-teal-700 hover:text-red-600 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Composer */}
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-2xl border border-slate-300 focus-within:border-sky-500 focus-within:ring-2 focus-within:ring-sky-500/20 p-2 flex items-center gap-2"
        >
          <label
            title="Upload travel image or document (JPG, PNG, WebP, PDF, TXT)"
            className="p-2.5 rounded-xl text-slate-500 hover:text-sky-700 hover:bg-sky-50 cursor-pointer shrink-0"
          >
            <Paperclip className="w-4 h-4" />
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf,text/plain,text/markdown"
              className="sr-only"
              onChange={handleFileChange}
            />
          </label>

          {speechSupported && (
            <button
              type="button"
              onClick={toggleMic}
              title={listening ? 'Stop voice input' : 'Speak your travel question'}
              className={`p-2.5 rounded-xl shrink-0 cursor-pointer transition-colors ${
                listening
                  ? 'bg-red-50 text-red-600'
                  : 'text-slate-500 hover:text-sky-700 hover:bg-sky-50'
              }`}
            >
              {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
          )}

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              listening
                ? 'Listening…'
                : 'Ask about destinations, INR budgets, hotels, or itineraries…'
            }
            className="flex-1 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none py-2 px-1"
          />

          <button
            type="submit"
            disabled={sending || (!input.trim() && !pendingFile)}
            className="px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-sm font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </div>
    </div>
  );
}
