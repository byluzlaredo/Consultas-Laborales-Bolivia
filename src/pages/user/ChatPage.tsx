import { FormEvent, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Check, Copy, Download, ExternalLink, MessageCircle, PanelLeftClose, PanelLeftOpen, Pencil, Plus, RefreshCw } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { useAuth } from '../../context/AuthContext';
import { normalizeMultilineTextForSave, normalizeTextField } from '../../utils/textNormalization';

interface Citation {
  normativa: string;
  tipo: string;
  numero: string;
  articulo: string;
  relevance: number;
  version?: string | null;
  fuente?: string;
  fecha?: string | null;
  id_documento?: string;
  id_normativa?: string;
  pagina?: number | null;
}

function formatCitationReference(citation: Citation): {
  normLabel: string;
  subjectLabel: string;
  articleLabel: string;
  fileName: string;
} {
  const rawTitle = (citation.normativa || '').trim();
  const rawNumero = (citation.numero || '').trim();
  const rawTipo = (citation.tipo || '').trim();
  const rawArticulo = (citation.articulo || '').trim();

  let normLabel = '';
  let subjectLabel = '';

  const dsMatch = rawTitle.match(/^(?:DS|Decreto Supremo)\s*(\d+)\s*(.*)$/i);
  const dlMatch = rawTitle.match(/^(?:DL|Decreto Ley)\s*(\d+)\s*(.*)$/i);
  const rmMatch = rawTitle.match(/^RM\s*(\d+)\s+(\d{4})\s*(.*)$/i);
  const scpMatch = rawTitle.match(/^SCP\s*(\d+)\s+(\d{4})(?:\s+([A-Z0-9]+))?\s*(.*)$/i);
  const autoMatch = rawTitle.match(/^Auto Supremo\s*(\d+)\s+(\d{4})\s*(.*)$/i);
  const instMatch = rawTitle.match(/^Instructivo\s+([A-Z]+)\s+(\d+)\s+(\d{4})\s*(.*)$/i);
  const leyMatch = rawTitle.match(/^Ley\s+(\d+)\s*(.*)$/i);

  if (dsMatch) {
    normLabel = `Decreto Supremo N° ${dsMatch[1]}`;
    subjectLabel = dsMatch[2].trim();
  } else if (dlMatch) {
    normLabel = `Decreto Ley N° ${dlMatch[1]}`;
    subjectLabel = dlMatch[2].trim();
  } else if (rmMatch) {
    normLabel = `Resolución Ministerial N° ${rmMatch[1]}/${rmMatch[2]}`;
    subjectLabel = rmMatch[3].trim();
  } else if (scpMatch) {
    const sala = scpMatch[3] ? `-${scpMatch[3]}` : '';
    normLabel = `Sentencia Constitucional Plurinacional N° ${scpMatch[1]}/${scpMatch[2]}${sala}`;
    subjectLabel = scpMatch[4].trim();
  } else if (autoMatch) {
    normLabel = `Auto Supremo N° ${autoMatch[1]}/${autoMatch[2]}`;
    subjectLabel = autoMatch[3].trim();
  } else if (instMatch) {
    normLabel = `Instructivo ${instMatch[1]} N° ${instMatch[2]}/${instMatch[3]}`;
    subjectLabel = instMatch[4].trim();
  } else if (leyMatch) {
    if (leyMatch[1] === '19441218') {
      normLabel = 'Ley de 18 de diciembre de 1944';
      subjectLabel = leyMatch[2].trim() || 'Aguinaldo de Navidad';
    } else {
      normLabel = `Ley N° ${leyMatch[1]}`;
      subjectLabel = leyMatch[2].trim();
    }
  } else if (/Constitucion Politica del Estado/i.test(rawTitle)) {
    normLabel = 'Constitución Política del Estado (CPE)';
  } else if (/Ley General del Trabajo/i.test(rawTitle)) {
    normLabel = 'Ley General del Trabajo (LGT)';
    subjectLabel = 'Ley de 8 de diciembre de 1942';
  } else if (/Codigo de Seguridad Social/i.test(rawTitle)) {
    normLabel = 'Código de Seguridad Social';
    subjectLabel = 'Ley de 14 de diciembre de 1956';
  } else {
    const cleanNum = !/normativa laboral boliviana/i.test(rawNumero) ? rawNumero : '';
    if (rawTipo && cleanNum && !rawTitle.toLowerCase().includes(cleanNum.toLowerCase())) {
      normLabel = `${rawTipo} ${/^\d/.test(cleanNum) ? `N° ${cleanNum}` : cleanNum}`;
      subjectLabel = rawTitle;
    } else {
      normLabel = rawTitle || `${rawTipo} ${cleanNum}`.trim() || 'Normativa laboral';
    }
  }

  const articleLabel = rawArticulo && !/^texto normativo$/i.test(rawArticulo)
    ? rawArticulo
    : 'Disposición general';

  const safeFile = `${normLabel}${subjectLabel ? `_${subjectLabel}` : ''}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'normativa_laboral';

  return {
    normLabel,
    subjectLabel,
    articleLabel,
    fileName: `${safeFile}.pdf`,
  };
}

interface ChatResponse {
  answer: string;
  citations: Citation[];
  hasContext: boolean;
}

interface Message {
  role: 'user' | 'assistant';
  content: string;
  citations?: Citation[];
}

const COMMUNICATION_ERROR = 'Error de comunicación con el servidor';

interface ChatSummary { id: number; title: string; createdAt: string; updatedAt: string | null; messageCount: number; }
interface ChatDetail { id: number; title: string; messages: Array<{ question: string; answer: string; citations?: Citation[]; createdAt: string }>; }

export const cleanLatexMath = (text: string): string => {
  if (!text) return '';
  return text
    // Normalize escaped brackets \[ ... \] and $$ ... $$ into clean calculation lines
    .replace(/\\\[\s*([\s\S]*?)\s*\\\]/g, '\n\n> **Cálculo:** $1\n\n')
    .replace(/\$\$\s*([\s\S]*?)\s*\$\$/g, '\n\n> **Cálculo:** $1\n\n')
    // Match bracketed math expressions like [ \text{...} ... ] or [ Indemnización = ... ]
    .replace(/\[\s*(\\text\{[^\n\]]+|[^[\]\n]*?(?:\\times|\\frac|=)[^[\]\n]*?)\s*\]/g, '\n\n> **Cálculo:** $1\n\n')
    // Remove \text{...}
    .replace(/\\text\{([^}]+)\}/g, '$1')
    .replace(/\\textbf\{([^}]+)\}/g, '**$1**')
    .replace(/\\textit\{([^}]+)\}/g, '*$1*')
    // Convert mathematical operators
    .replace(/\\times/g, '×')
    .replace(/\\cdot/g, '·')
    .replace(/\\div/g, '÷')
    .replace(/\\approx/g, '≈')
    .replace(/\\le(q)?\b/g, '≤')
    .replace(/\\ge(q)?\b/g, '≥')
    // Convert fractions \frac{num}{den} -> (num) / den
    .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, '($1) / $2')
    // Remove sizing/bracketing commands
    .replace(/\\left\(/g, '(')
    .replace(/\\right\)/g, ')')
    .replace(/\\left\[/g, '[')
    .replace(/\\right\]/g, ']')
    // Spacing
    .replace(/\\quad/g, ' ')
    .replace(/\\qquad/g, '  ')
    .replace(/\\[,;!]/g, ' ')
    .replace(/\\\\/g, '\n')
    // Strip isolated inline dollar signs containing text/math
    .replace(/\$([^$\n]+)\$/g, (_m, p1) => {
      return p1.replace(/\\text\{([^}]+)\}/g, '$1').replace(/\\times/g, '×').trim();
    })
    .replace(/[ \t]{2,}/g, ' ');
};

export default function ChatPage(): JSX.Element {
  const { token } = useAuth();
  const [searchParams] = useSearchParams();
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [chats, setChats] = useState<ChatSummary[]>([]);
  const [activeChatId, setActiveChatId] = useState<number | null>(null);
  const [isChatListOpen, setIsChatListOpen] = useState(() => window.matchMedia('(min-width: 1024px)').matches);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  const [error, setError] = useState('');
  const [copiedMessage, setCopiedMessage] = useState<number | null>(null);
  const submitLock = useRef(false);
  const pendingRequest = useRef<{ question: string; id: string } | null>(null);
  const messagesContainerRef = useRef<HTMLElement | null>(null);
  const lastMessageRef = useRef<HTMLElement | null>(null);

  const authHeaders: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};

  const loadChats = async (): Promise<ChatSummary[]> => {
    const response = await fetch('/api/chat', { headers: authHeaders });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(COMMUNICATION_ERROR);
    return data.data as ChatSummary[];
  };

  useEffect(() => {
    const container = messagesContainerRef.current;
    const lastMessage = lastMessageRef.current;
    if (container && lastMessage) {
      const targetTop = Math.max(0, lastMessage.offsetTop - container.offsetTop - 16);
      container.scrollTo({ top: targetTop, behavior: 'smooth' });
    }
  }, [messages]);

  const copyMessage = async (content: string, index: number): Promise<void> => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedMessage(index);
      window.setTimeout(() => setCopiedMessage(null), 1600);
    } catch {
      setError(COMMUNICATION_ERROR);
    }
  };

  const downloadMessage = (content: string, index: number): void => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `respuesta-legal-${index + 1}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleCitationDocument = async (citation: Citation, download: boolean): Promise<void> => {
    // Abrir la pestaña de inmediato (dentro del clic) para que el navegador no la bloquee.
    const viewer = download ? null : window.open('', '_blank');
    try {
      setError('');
      const params = new URLSearchParams();
      if (citation.id_documento) params.set('idDocumento', citation.id_documento);
      if (citation.id_normativa) params.set('idNormativa', citation.id_normativa);
      if (citation.normativa) params.set('normativa', citation.normativa);
      if (citation.numero) params.set('numero', citation.numero);
      if (citation.articulo) params.set('articulo', citation.articulo);
      if (citation.pagina) params.set('pagina', String(citation.pagina));
      if (download) params.set('download', '1');

      const response = await fetch(`/api/normativa/documento/archivo?${params.toString()}`, {
        headers: authHeaders,
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || 'No se pudo obtener el documento normativo.');
      }
      const page = Number(response.headers.get('X-Pdf-Page')) || null;
      const blob = await response.blob();
      const pdfBlob = new Blob([blob], { type: 'application/pdf' });
      const url = URL.createObjectURL(pdfBlob);
      const { fileName } = formatCitationReference(citation);

      if (download) {
        const link = document.createElement('a');
        link.href = url;
        link.download = fileName;
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 2000);
      } else {
        const target = page ? `${url}#page=${page}` : url;
        if (viewer) viewer.location.href = target;
        else window.open(target, '_blank');
        window.setTimeout(() => URL.revokeObjectURL(url), 120000);
      }
    } catch (docError) {
      viewer?.close();
      setError(docError instanceof Error ? docError.message : 'No se pudo abrir el documento normativo.');
    }
  };

  const openChat = async (chatId: number): Promise<void> => {
    setIsLoadingHistory(true);
    try {
      const response = await fetch(`/api/chat/${chatId}`, { headers: authHeaders });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(COMMUNICATION_ERROR);
      const detail = data.data as ChatDetail;
      setActiveChatId(detail.id);
      setMessages(detail.messages.flatMap((message) => [
        { role: 'user' as const, content: message.question },
        { role: 'assistant' as const, content: message.answer, citations: message.citations },
      ]));
    } catch (historyError) {
      setError(historyError instanceof Error ? historyError.message : COMMUNICATION_ERROR);
    } finally { setIsLoadingHistory(false); }
  };

  useEffect(() => {
    const load = async (): Promise<void> => {
      try {
        const loadedChats = await loadChats();
        setChats(loadedChats);
        const requestedChatId = Number(searchParams.get('chatId'));
        const chatToOpen = loadedChats.find((chat) => chat.id === requestedChatId) || loadedChats[0];
        if (chatToOpen) await openChat(chatToOpen.id);
        else setIsLoadingHistory(false);
      } catch (historyError) {
        setError(historyError instanceof Error ? historyError.message : COMMUNICATION_ERROR);
        setIsLoadingHistory(false);
      }
    };
    void load();
  }, [token, searchParams]);

  const startNewChat = (): void => {
    pendingRequest.current = null;
    setActiveChatId(null);
    setMessages([]);
    setQuestion('');
    setError('');
  };

  const submit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    if (submitLock.current || isLoading) return;
    submitLock.current = true;
    setError('');
    const trimmedQuestion = normalizeMultilineTextForSave(
      question.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g, '')
    );
    if (!trimmedQuestion) {
      setError('Ingrese una consulta válida para procesar');
      submitLock.current = false;
      return;
    }
    if (trimmedQuestion.length > 500) {
      setError('La consulta excede el límite permitido de 500 caracteres');
      submitLock.current = false;
      return;
    }

    const requestId = pendingRequest.current?.question === trimmedQuestion
      ? pendingRequest.current.id
      : crypto.randomUUID();
    pendingRequest.current = { question: trimmedQuestion, id: requestId };
    setMessages((current) => [...current, { role: 'user', content: trimmedQuestion }]);
    setIsLoading(true);

    try {
      const response = await fetch('/api/chat/query', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders,
        },
        body: JSON.stringify({ question: trimmedQuestion, chatId: activeChatId, requestId }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || COMMUNICATION_ERROR);
      const result = data.data as ChatResponse & { chatId: number };
      if (!result.answer?.trim()) throw new Error(COMMUNICATION_ERROR);
      setActiveChatId(result.chatId);
      setMessages((current) => [...current, { role: 'assistant', content: result.answer, citations: result.citations }]);
      setQuestion('');
      pendingRequest.current = null;
      try {
        setChats(await loadChats());
      } catch {
        setError('La respuesta se guardó, pero no se pudo actualizar la lista de conversaciones.');
      }
    } catch (chatError) {
      setMessages((current) => {
        let lastUserIndex = -1;
        for (let index = current.length - 1; index >= 0; index -= 1) {
          if (current[index].role === 'user' && current[index].content === trimmedQuestion) {
            lastUserIndex = index;
            break;
          }
        }
        return lastUserIndex < 0 ? current : current.filter((_message, index) => index !== lastUserIndex);
      });
      setQuestion(trimmedQuestion);
      setError(chatError instanceof Error ? chatError.message : COMMUNICATION_ERROR);
    } finally {
      setIsLoading(false);
      submitLock.current = false;
    }
  };

  return (
    <main className="flex min-h-0 flex-1 flex-col bg-[#F8F9FA] px-3 py-3 sm:px-6 sm:py-4 lg:px-8">
      <div className="relative mx-auto flex min-h-0 w-full max-w-[1600px] flex-1 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-soft sm:rounded-[28px] lg:flex-row">
        <aside id="chat-history-list" className={`flex shrink-0 flex-col overflow-hidden border-b border-slate-200 bg-[#F8F9FA] transition-[height,width] duration-200 lg:min-h-0 lg:border-b-0 lg:border-r ${
          isChatListOpen
            ? 'absolute inset-x-0 top-0 z-30 max-h-[65dvh] rounded-t-2xl p-3 shadow-lg sm:p-5 lg:static lg:max-h-none lg:rounded-none lg:shadow-none lg:w-72'
            : 'hidden p-2 lg:static lg:flex lg:h-auto lg:w-[72px]'
        }`}>
          <div className={`flex shrink-0 items-center gap-3 ${isChatListOpen ? 'justify-between' : 'justify-between lg:flex-col'}`}>
            {isChatListOpen ? (
              <button type="button" onClick={() => setIsChatListOpen(false)} className="ml-auto flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-600 transition hover:bg-white hover:text-[#1F4E34]" aria-label="Ocultar conversaciones" aria-expanded="true" aria-controls="chat-history-list">
                <PanelLeftClose size={19} />
              </button>
            ) : (
              <>
                <img src="/Imagenes/logosinnombre.png" alt="" className="h-9 w-9 shrink-0 object-contain" />
                <button type="button" onClick={() => setIsChatListOpen(true)} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-600 transition hover:bg-white hover:text-[#1F4E34]" aria-label="Mostrar conversaciones" aria-expanded="false" aria-controls="chat-history-list">
                  <PanelLeftOpen size={19} />
                </button>
              </>
            )}
          </div>
          {isChatListOpen && (
            <>
              <button type="button" onClick={startNewChat} className="mt-4 flex w-full shrink-0 items-center gap-2 rounded-xl border border-[#1F4E34]/15 bg-white px-3 py-2.5 text-left text-sm font-semibold text-[#1F4E34] transition hover:bg-[#1F4E34]/5"><Plus size={17} />Nueva conversación</button>
              <h2 className="mt-6 px-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Recientes</h2>
            </>
          )}
          {isChatListOpen && <div className="mt-2 min-h-0 space-y-2 overflow-y-auto overscroll-contain lg:flex-1">
            {chats.map((chat) => <button type="button" key={chat.id} onClick={() => void openChat(chat.id)} className={`w-full rounded-xl px-3 py-3 text-left ${activeChatId === chat.id ? 'bg-[#1F4E34] text-white' : 'bg-white text-slate-700 hover:bg-[#1F4E34]/10'}`}><p className="truncate text-sm font-semibold">{chat.title}</p><p className={`mt-1 text-xs ${activeChatId === chat.id ? 'text-white/70' : 'text-slate-500'}`}>{chat.messageCount} {chat.messageCount === 1 ? 'intercambio' : 'intercambios'}</p></button>)}
            {!chats.length && <p className="rounded-xl bg-white p-3 text-xs text-slate-500">Todavía no tienes conversaciones.</p>}
          </div>}
        </aside>
        {isChatListOpen && <button type="button" className="absolute inset-0 z-20 bg-slate-900/20 lg:hidden" onClick={() => setIsChatListOpen(false)} aria-label="Cerrar lista de conversaciones" />}
        <section className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="shrink-0 border-b border-slate-200 px-4 py-3 sm:px-6 sm:py-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <button type="button" onClick={() => setIsChatListOpen(true)} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-600 transition hover:bg-[#1F4E34]/5 hover:text-[#1F4E34] lg:hidden" aria-label="Mostrar conversaciones" aria-expanded={isChatListOpen} aria-controls="chat-history-list"><PanelLeftOpen size={19} /></button>
              <div className="min-w-0"><h1 className="text-xl font-bold text-[#1F4E34] sm:text-2xl">Consulta laboral</h1><p className="mt-1 hidden text-sm text-slate-600 sm:block">Pregunta sobre legislación laboral boliviana cargada en el sistema.</p></div>
            </div>
            <Link to="/history" className="shrink-0 rounded-xl border border-[#1F4E34]/30 px-3 py-2 text-xs font-semibold text-[#1F4E34] transition hover:bg-[#1F4E34]/5 sm:text-sm">Historial</Link>
          </div>
        </header>

          <section ref={messagesContainerRef} className="min-h-[180px] flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-5 sm:space-y-5 sm:px-8 sm:py-6 lg:px-10 lg:py-8" aria-live="polite">
          {isLoadingHistory && <div className="flex items-center gap-2 py-12 text-sm text-slate-500"><RefreshCw size={16} className="animate-spin" />Cargando conversación...</div>}
          {!isLoadingHistory && messages.length === 0 && <div className="mx-auto max-w-3xl py-12 text-center text-slate-500"><MessageCircle className="mx-auto mb-3 text-[#C49A45]" size={30} /><p>Escribe una consulta para iniciar una conversación.</p></div>}
          {messages.map((message, index) => (
            <article
              key={`${message.role}-${index}`}
              ref={index === messages.length - 1 ? lastMessageRef : null}
              className={`mx-auto w-full max-w-3xl ${message.role === 'user' ? 'flex justify-end' : ''}`}
            >
              {message.role === 'user' ? (
                <div className="flex max-w-full items-end gap-2">
                  <p className="w-fit max-w-full whitespace-pre-wrap rounded-2xl bg-[#1F4E34] px-4 py-3 text-sm leading-6 text-white sm:px-5">{message.content}</p>
                  <button
                    type="button"
                    onClick={() => { setQuestion(message.content); setError(''); }}
                    className="mb-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-300 text-slate-600 hover:bg-slate-100"
                    aria-label="Editar y volver a enviar este mensaje"
                    title="Editar y volver a enviar"
                  >
                    <Pencil size={14} />
                  </button>
                </div>
              ) : (
                <div className="text-sm leading-relaxed text-slate-800">
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm, remarkMath]}
                    rehypePlugins={[rehypeKatex]}
                    components={{
                      h1: ({ children }) => <h1 className="mt-4 mb-2 text-xl font-bold text-[#1F4E34]">{children}</h1>,
                      h2: ({ children }) => <h2 className="mt-4 mb-2.5 border-b border-slate-200 pb-1.5 text-lg font-bold text-[#1F4E34]">{children}</h2>,
                      h3: ({ children }) => <h3 className="mt-3 mb-1.5 text-base font-semibold text-[#1F4E34]">{children}</h3>,
                      p: ({ children }) => <p className="mb-2.5 leading-relaxed text-sm text-slate-800">{children}</p>,
                      strong: ({ children }) => <strong className="font-bold text-slate-900">{children}</strong>,
                      ul: ({ children }) => <ul className="mb-3 list-disc space-y-1 pl-5 text-sm text-slate-800">{children}</ul>,
                      ol: ({ children }) => <ol className="mb-3 list-decimal space-y-1 pl-5 text-sm text-slate-800">{children}</ol>,
                      li: ({ children }) => <li className="leading-relaxed">{children}</li>,
                      blockquote: ({ children }) => (
                        <blockquote className="my-3 rounded-xl border-l-4 border-[#1F4E34] bg-emerald-50/80 p-3.5 text-sm font-medium text-slate-800 shadow-xs">
                          {children}
                        </blockquote>
                      ),
                      table: ({ children }) => (
                        <div className="my-4 overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
                          <table className="min-w-full divide-y divide-slate-200 text-left text-xs sm:text-sm">
                            {children}
                          </table>
                        </div>
                      ),
                      thead: ({ children }) => <thead className="bg-[#1F4E34] text-white font-semibold">{children}</thead>,
                      th: ({ children }) => <th className="px-3.5 py-2.5 font-semibold text-white tracking-wide">{children}</th>,
                      tbody: ({ children }) => <tbody className="divide-y divide-slate-100 bg-white">{children}</tbody>,
                      tr: ({ children }) => <tr className="hover:bg-slate-50 transition-colors">{children}</tr>,
                      td: ({ children }) => <td className="px-3.5 py-2.5 text-slate-700">{children}</td>,
                      hr: () => <hr className="my-3.5 border-slate-200" />,
                      code: ({ children }) => (
                        <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-[#1F4E34]">
                          {children}
                        </code>
                      ),
                    }}
                  >
                    {cleanLatexMath(message.content)}
                  </ReactMarkdown>
                </div>
              )}
              {message.role === 'assistant' && <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-300/70 pt-3"><button type="button" onClick={() => void copyMessage(message.content, index)} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-white" aria-label="Copiar respuesta">{copiedMessage === index ? <Check size={14} /> : <Copy size={14} />}{copiedMessage === index ? 'Copiada' : 'Copiar'}</button><button type="button" onClick={() => downloadMessage(message.content, index)} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-white" aria-label="Descargar respuesta"><Download size={14} />Descargar</button></div>}
              {message.citations && message.citations.some((citation) => citation.normativa || citation.tipo || citation.numero || citation.articulo) && (
                <details open className="mt-4 border-t border-slate-300/70 pt-3">
                  <summary className="cursor-pointer text-sm font-semibold text-[#1F4E34]">Referencias legales ({message.citations.length})</summary>
                  <div className="mt-3 space-y-2 text-xs text-slate-600">
                    {message.citations.filter((citation) => citation.normativa || citation.tipo || citation.numero || citation.articulo).map((citation, citationIndex) => (
                      <p key={`${citation.articulo}-${citationIndex}`} className="flex flex-wrap items-baseline gap-x-1">
                        <button
                          type="button"
                          onClick={() => void handleCitationDocument(citation, false)}
                          title="Abrir el documento en el artículo citado"
                          className="text-left hover:text-[#1F4E34] hover:underline"
                        >
                          <strong>{citation.normativa}</strong> · {citation.tipo} {citation.numero} · {citation.articulo}{citation.version ? ` · Versión ${citation.version}` : ''}{citation.fuente ? ` · Fuente: ${citation.fuente}` : ''}{citation.fecha ? ` · Fecha: ${citation.fecha}` : ''}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleCitationDocument(citation, false)}
                          aria-label="Abrir documento"
                          title="Abrir documento"
                          className="inline-flex translate-y-0.5 text-[#1F4E34] hover:text-[#C49A45]"
                        >
                          <ExternalLink size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleCitationDocument(citation, true)}
                          aria-label="Descargar PDF"
                          title="Descargar PDF"
                          className="inline-flex translate-y-0.5 text-[#1F4E34] hover:text-[#C49A45]"
                        >
                          <Download size={12} />
                        </button>
                      </p>
                    ))}
                  </div>
                </details>
              )}
            </article>
          ))}
          {isLoading && <div className="mx-auto w-full max-w-3xl rounded-2xl bg-[#F8F9FA] p-4 text-sm text-slate-500">Consultando la base legal...</div>}
        </section>

        <form onSubmit={submit} className="shrink-0 border-t border-slate-200 bg-white px-4 py-2 sm:px-8 sm:py-3">
          <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-2 shadow-sm sm:rounded-3xl sm:p-2">
            <label htmlFor="question" className="sr-only">Tu consulta de seguimiento</label>
            <textarea
              id="question"
              maxLength={500}
              rows={1}
              value={question}
              disabled={isLoading}
              onChange={(event) => setQuestion(normalizeTextField(event.target.value))}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault();
                  event.currentTarget.form?.requestSubmit();
                }
              }}
              className="h-8 w-full resize-none border-0 bg-transparent p-1 text-sm leading-6 text-slate-800 outline-none placeholder:text-slate-400 focus:ring-0 disabled:cursor-not-allowed disabled:opacity-70"
              placeholder="Escribe tu consulta laboral..."
            />
            <div className="mt-1 flex items-center justify-between gap-4 border-t border-slate-100 pt-1 text-xs text-slate-500"><span>{question.length}/500</span><button type="submit" disabled={isLoading} className="btn-primary rounded-full px-5 py-1.5 disabled:opacity-50">{isLoading ? 'Procesando...' : 'Enviar consulta'}</button></div>
          </div>
          {error && <div className="mx-auto mt-3 max-w-3xl rounded-xl border border-[#8B0000]/20 bg-[#8B0000]/5 px-4 py-3 text-sm text-[#8B0000]">{error}</div>}
        </form>
        </section>
      </div>
    </main>
  );
}
