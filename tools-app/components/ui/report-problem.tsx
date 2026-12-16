import React, { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { TOOLS_DATA } from '../../lib/constants';
import { ThemeMode, THEME_LABELS } from '../layout/layout';

const ISSUES_URL = 'https://github.com/cfarfan/cfarfan.github.io/issues/new';

const REPORT_KINDS = [
  { k: 'bug', label: 'Bug or wrong output', form: 'report-tool-bug.yml', tag: 'Tool bug', labels: 'tools,report,bug' },
  { k: 'display', label: 'Page or layout looks broken', form: 'report-tool-display.yml', tag: 'Tool display', labels: 'tools,report,display' },
  { k: 'feature', label: 'Idea or improvement', form: 'report-tool-feature.yml', tag: 'Tool idea', labels: 'tools,report,enhancement' },
  { k: 'other', label: 'Something else', form: 'report-tool-other.yml', tag: 'Tools', labels: 'tools,report' },
] as const;

type ReportKind = (typeof REPORT_KINDS)[number]['k'];

interface ReportProblemModalProps {
  open: boolean;
  onClose: () => void;
  theme: ThemeMode;
}

export const ReportProblemModal: React.FC<ReportProblemModalProps> = ({ open, onClose, theme }) => {
  const [kind, setKind] = useState<ReportKind>('bug');
  const [details, setDetails] = useState('');
  const dialogRef = useRef<HTMLDialogElement>(null);
  const location = useLocation();

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open && !dlg.open) {
      dlg.showModal();
    } else if (!open && dlg.open) {
      dlg.close();
    }
  }, [open]);

  const slug = location.pathname.replace(/^\/(tools\/)?/, '').replace(/\/$/, '');
  const activeTool = TOOLS_DATA.find((t) => t.id === slug);
  const toolLabel = activeTool
    ? `${activeTool.id} · ${activeTool.name}`
    : slug
      ? `tools · ${slug}`
      : 'tools · index';
  const pageTitle = activeTool ? activeTool.name : 'Browser Utilities';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const chosen = REPORT_KINDS.find((r) => r.k === kind) || REPORT_KINDS[0];
    const params = new URLSearchParams({
      template: chosen.form,
      labels: chosen.labels,
      title: `[${chosen.tag}] ${pageTitle}`,
      page: window.location.href,
      tool: toolLabel,
      theme: `${THEME_LABELS[theme]} (${theme})`,
      details: details.trim(),
    });
    window.open(`${ISSUES_URL}?${params.toString()}`, '_blank', 'noopener,noreferrer');
    setDetails('');
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      className="p-0 bg-transparent max-w-lg w-[calc(100%-2rem)] backdrop:bg-black/60"
    >
      <form
        onSubmit={handleSubmit}
        className="p-6 md:p-8 rounded-[20px] border-[3px] flex flex-col gap-5"
        style={{
          background: '#fffaf0',
          color: '#141414',
          borderColor: '#141414',
          boxShadow: '9px 10px 0 var(--hero)',
        }}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl uppercase tracking-tight m-0">Report a problem</h2>
            <p className="font-mono text-xs opacity-65 mt-1 m-0">{toolLabel}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="font-bold text-lg px-2.5 py-0.5 rounded-lg border-2 border-[#141414] hover:bg-[#141414] hover:text-[#fffaf0] transition-colors cursor-pointer"
          >
            ×
          </button>
        </div>

        <fieldset className="border-2 border-[#141414] rounded-xl p-4 flex flex-col gap-2.5 m-0">
          <legend className="font-mono text-xs font-bold uppercase tracking-wider px-2">
            What kind of issue?
          </legend>
          {REPORT_KINDS.map((item) => (
            <label key={item.k} className="flex items-center gap-2.5 text-sm font-semibold cursor-pointer">
              <input
                type="radio"
                name="kind"
                value={item.k}
                checked={kind === item.k}
                onChange={() => setKind(item.k)}
                className="accent-[#141414] w-4 h-4"
              />
              <span>{item.label}</span>
            </label>
          ))}
        </fieldset>

        <label className="flex flex-col gap-2 text-sm font-bold">
          <span>Details</span>
          <textarea
            rows={4}
            maxLength={3000}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder="Describe what happened and what you expected..."
            className="w-full rounded-xl border-2 border-[#141414] bg-white p-3 font-mono text-xs text-[#141414] outline-none resize-y"
          />
        </label>

        <p className="text-xs opacity-70 m-0 leading-relaxed">
          Opens a prefilled GitHub issue tagged <code>tools</code> on{' '}
          <strong>cfarfan/cfarfan.github.io</strong>. No account data passes through this page.
        </p>

        <div className="flex items-center justify-end gap-3 pt-1">
          <button type="button" onClick={onClose} className="lbtn sm">
            Cancel
          </button>
          <button
            type="submit"
            className="lbtn sm"
            style={{ background: 'var(--hero)', color: 'var(--hero-ink)' }}
          >
            Open on GitHub →
          </button>
        </div>
      </form>
    </dialog>
  );
};
