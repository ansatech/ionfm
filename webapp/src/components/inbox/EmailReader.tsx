import { Link } from 'react-router-dom';
import { Reply } from 'lucide-react';
import { formatDateTime } from '../../lib/constants';
import { Button, EmptyState } from '../ui';
import type { InboxMessage } from './types';

function buildSandboxedHtml(html: string): string {
  const headInject =
    '<base target="_blank" rel="noopener noreferrer">' +
    '<style>html,body{margin:0;padding:16px;font-family:"Plus Jakarta Sans",system-ui,-apple-system,sans-serif;font-size:13px;line-height:1.55;color:#2F3133;background:#fff;overflow-wrap:anywhere;word-break:break-word;}img,table{max-width:100%!important;height:auto!important;}a{color:#3F6614;}</style>';
  if (/<head[^>]*>/i.test(html)) {
    return html.replace(/<head[^>]*>/i, (m) => `${m}${headInject}`);
  }
  return `<!doctype html><html><head>${headInject}</head><body>${html}</body></html>`;
}

export function EmailReader({
  message,
  viewMode,
  onChangeViewMode,
  onReply,
}: {
  message: InboxMessage | null;
  viewMode: 'html' | 'text';
  onChangeViewMode: (mode: 'html' | 'text') => void;
  onReply: (msg: InboxMessage) => void;
}) {
  return (
    <section className="lg:col-span-8 bg-white rounded-xl border border-[var(--line)] flex flex-col min-w-0 overflow-hidden">
      {!message ? (
        <div className="flex-1 flex items-center justify-center">
          <EmptyState message="Select an email to read or log as a job" />
        </div>
      ) : (
        <>
          <div className="p-4 border-b border-[var(--line2)] flex flex-wrap items-start justify-between gap-3 shrink-0">
            <div className="min-w-0 flex-1">
              <h3 className="text-base font-bold text-[var(--head)] break-words">
                {message.subject}
              </h3>
              <div className="text-xs text-[var(--muted)] mt-0.5 break-words">
                From:{' '}
                {message.fromName
                  ? `${message.fromName} <${message.fromEmail}>`
                  : message.fromEmail}{' '}
                · {formatDateTime(message.receivedAt)}
                {message.connection?.gmailEmail ? ` · To: ${message.connection.gmailEmail}` : ''}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {message.bodyHtml && (
                <div className="flex rounded-lg border border-[var(--line)] overflow-hidden text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => onChangeViewMode('html')}
                    className={`px-2.5 py-1 ${viewMode === 'html' ? 'bg-[var(--head)] text-white' : 'bg-white text-[var(--ink)]'}`}
                  >
                    Rich
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeViewMode('text')}
                    className={`px-2.5 py-1 ${viewMode === 'text' ? 'bg-[var(--head)] text-white' : 'bg-white text-[var(--ink)]'}`}
                  >
                    Text
                  </button>
                </div>
              )}
              <Button variant="secondary" onClick={() => onReply(message)}>
                <Reply className="w-3.5 h-3.5" />
                <span>Reply</span>
              </Button>
              <Link
                to="/jobs/new"
                className="px-3 py-1.5 rounded-lg bg-[var(--lime)] hover:bg-[var(--limeDeep)] text-white text-xs font-semibold"
              >
                Log as Job
              </Link>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-hidden">
            {message.bodyHtml && viewMode === 'html' ? (
              <iframe
                title={message.subject}
                sandbox="allow-popups allow-popups-to-escape-sandbox"
                srcDoc={buildSandboxedHtml(message.bodyHtml)}
                className="w-full h-full border-0 bg-white"
              />
            ) : (
              <div className="h-full overflow-y-auto p-5">
                <pre className="text-xs text-[var(--ink)] whitespace-pre-wrap break-words [overflow-wrap:anywhere] font-sans leading-relaxed">
                  {message.bodyText || message.snippet || ''}
                </pre>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}
