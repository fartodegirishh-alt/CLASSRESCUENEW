import { useState } from 'react';
import { Check, Copy, FileText } from 'lucide-react';

interface NoticeCardProps {
  noticeText: string;
  resolvedAt?: string;
}

export function NoticeCard({ noticeText, resolvedAt }: NoticeCardProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(noticeText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback copy via temporary textarea
      const area = document.createElement('textarea');
      area.value = noticeText;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      document.body.removeChild(area);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white">
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
        <div className="flex items-center gap-2.5">
          <FileText className="h-4 w-4 text-[#2563EB]" />
          <h2 className="text-sm font-semibold text-slate-900">
            Student Notice Generator
          </h2>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            copied
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5" />
              Copied Notice
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              Copy Notice
            </>
          )}
        </button>
      </div>

      <div className="p-5">
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3.5 text-sm leading-relaxed text-slate-800 whitespace-pre-line">
          {noticeText}
        </div>
        {resolvedAt && (
          <p className="mt-2.5 text-xs text-slate-500 tabular-nums">
            Generated at {resolvedAt} · Ready to share with class WhatsApp or notice board
          </p>
        )}
      </div>
    </section>
  );
}
