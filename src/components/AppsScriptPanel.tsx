import JSZip from 'jszip';
import { Check, Copy, Download, FileCode2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Translations } from '../i18n';
import type { AppsScriptFileItem } from '../types';

interface AppsScriptPanelProps {
  adminToken: string;
  t: Translations;
  onNotify: (msg: string, type: 'success' | 'error') => void;
}

export function AppsScriptPanel({ adminToken, t, onNotify }: AppsScriptPanelProps) {
  const [files, setFiles] = useState<AppsScriptFileItem[]>([]);
  const [selectedName, setSelectedName] = useState<string>('Code.gs');
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/admin/apps-script-bundle', {
      headers: { Authorization: `Bearer ${adminToken}` },
    })
      .then((res) => res.json())
      .then((json) => {
        if (!cancelled && Array.isArray(json.files)) {
          setFiles(json.files);
          if (json.files[0]?.filename) {
            setSelectedName(json.files[0].filename);
          }
        }
      })
      .catch(() => {
        if (!cancelled) onNotify(t.errorGeneric, 'error');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [adminToken, onNotify, t.errorGeneric]);

  const activeFile = files.find((f) => f.filename === selectedName) || files[0] || null;

  const handleCopy = async () => {
    if (!activeFile) return;
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      onNotify(t.copiedCode, 'success');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify(t.errorGeneric, 'error');
    }
  };

  const handleDownloadSingle = (file: AppsScriptFileItem) => {
    const blob = new Blob([file.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadZip = async () => {
    const zip = new JSZip();
    for (const file of files) {
      zip.file(file.filename, file.content);
    }
    const blob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'TS-FLD-Billing-AppsScript.zip';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onNotify('Downloaded TS-FLD-Billing-AppsScript.zip', 'success');
  };

  if (loading) {
    return (
      <div className="soft-card rounded-2xl p-8 text-center text-sm text-[#646B84]">
        {t.loadingText}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="soft-card flex flex-col gap-3 rounded-2xl p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-base font-semibold text-[#30354B]">
            Google Apps Script Deployment Package
          </h3>
          <p className="mt-0.5 text-xs text-[#646B84]">
            Ready-to-paste Code.gs, Index.html, Styles.html, JavaScript.html, Admin.html, and SETUP_GUIDE.md for single-account Google Sheets &amp; Google Drive deployment.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownloadZip}
          className="touch-target inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#7564C8] px-5 text-sm font-semibold text-white hover:bg-[#6251B6]"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          <span>{t.downloadZipBtn}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[260px_1fr]">
        <div className="soft-card space-y-1.5 rounded-2xl p-3">
          {files.map((file) => {
            const active = file.filename === activeFile?.filename;
            return (
              <button
                key={file.filename}
                type="button"
                onClick={() => setSelectedName(file.filename)}
                className={`flex min-h-[48px] w-full cursor-pointer items-center gap-2.5 rounded-xl px-3.5 py-2 text-left transition-colors ${
                  active
                    ? 'bg-[#E8DFFF] text-[#4E3EA2]'
                    : 'text-[#30354B] hover:bg-[#F4F5FA]'
                }`}
              >
                <FileCode2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate text-sm font-semibold">{file.filename}</span>
              </button>
            );
          })}
        </div>

        {activeFile && (
          <div className="soft-card overflow-hidden rounded-2xl">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EEF0F7] px-4 py-3">
              <div>
                <p className="text-sm font-bold text-[#30354B]">{activeFile.filename}</p>
                <p className="text-xs text-[#646B84]">{activeFile.description}</p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl bg-[#E8DFFF] px-3.5 text-xs font-semibold text-[#4E3EA2] hover:bg-[#DDD1FF]"
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copied ? t.copiedCode : t.copyCodeBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadSingle(activeFile)}
                  className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl bg-[#F2F4FA] px-3.5 text-xs font-semibold text-[#30354B] hover:bg-[#E7EAF3]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{t.downloadFileBtn}</span>
                </button>
              </div>
            </div>
            <pre className="max-h-[480px] overflow-auto bg-[#23273A] p-4 text-xs leading-relaxed text-[#E9ECF7]">
              <code>{activeFile.content}</code>
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}
