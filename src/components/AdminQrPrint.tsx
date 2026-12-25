import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Download, ExternalLink, RotateCcw } from 'lucide-react';
import { QRCodeCanvas, QRCodeSVG } from 'qrcode.react';

export const DEFAULT_GUEST_URL = 'https://qr-heritage-alpha.vercel.app';

interface NormalizedQrResult {
  value: string;
  valid: boolean;
  autoPrefixed: boolean;
}

function normalizeQrUrl(raw: string): NormalizedQrResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { value: DEFAULT_GUEST_URL, valid: true, autoPrefixed: false };
  }

  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) {
    return { value: DEFAULT_GUEST_URL, valid: false, autoPrefixed: false };
  }

  const hasProtocol = /^https?:\/\//i.test(trimmed);
  const candidate = hasProtocol ? trimmed : `https://${trimmed}`;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { value: DEFAULT_GUEST_URL, valid: false, autoPrefixed: false };
    }
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      return { value: DEFAULT_GUEST_URL, valid: false, autoPrefixed: false };
    }
    const clean =
      parsed.pathname === '/' && !parsed.search && !parsed.hash
        ? parsed.origin
        : parsed.toString();
    return { value: clean, valid: true, autoPrefixed: !hasProtocol };
  } catch {
    return { value: DEFAULT_GUEST_URL, valid: false, autoPrefixed: false };
  }
}

export function AdminQrPrint() {
  const [targetUrl, setTargetUrl] = useState<string>(DEFAULT_GUEST_URL);
  const [downloaded, setDownloaded] = useState(false);
  const qrCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const normalized = useMemo(() => normalizeQrUrl(targetUrl), [targetUrl]);
  const safeQrUrl = normalized.value;

  useEffect(() => {
    if (!downloaded) return;
    const timer = window.setTimeout(() => setDownloaded(false), 2200);
    return () => window.clearTimeout(timer);
  }, [downloaded]);

  const handleDownloadPng = () => {
    const qrCanvas = qrCanvasRef.current;
    if (!qrCanvas) return;

    const size = 1200;
    const quietZone = 112;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, size, size);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
      qrCanvas,
      quietZone,
      quietZone,
      size - quietZone * 2,
      size - quietZone * 2,
    );

    const triggerDownload = (href: string, revoke?: boolean) => {
      const link = document.createElement('a');
      link.download = 'THE-PBRU-HERITAGE-WiFi-QR.png';
      link.href = href;
      link.rel = 'noopener';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      if (revoke) {
        window.setTimeout(() => URL.revokeObjectURL(href), 1500);
      }
      setDownloaded(true);
    };

    if (typeof canvas.toBlob === 'function') {
      canvas.toBlob(
        (blob) => {
          if (blob) {
            triggerDownload(URL.createObjectURL(blob), true);
          } else {
            triggerDownload(canvas.toDataURL('image/png'));
          }
        },
        'image/png',
        1,
      );
    } else {
      triggerDownload(canvas.toDataURL('image/png'));
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-[#0F2544]">QR Code สำหรับวางใช้งาน</h2>
        <p className="text-sm text-slate-500">
          บันทึกไฟล์รูปความละเอียดสูงสำหรับนำไปวางใน Canva หรือเอกสารซองคีย์การ์ดได้ทันที
        </p>
      </div>

      {/* Off-screen high-resolution canvas dedicated to reliable PNG export */}
      <div className="sr-only" aria-hidden="true">
        <QRCodeCanvas
          ref={qrCanvasRef}
          value={safeQrUrl}
          size={1024}
          level="M"
          fgColor="#0F2544"
          bgColor="#FFFFFF"
          marginSize={0}
        />
      </div>

      <div className="max-w-md mx-auto rounded-2xl border border-slate-200 bg-white p-6 sm:p-7 flex flex-col items-center text-center space-y-5">
        <div className="p-3 rounded-2xl border border-slate-200 bg-white shadow-xs">
          <QRCodeSVG
            value={safeQrUrl}
            size={220}
            level="M"
            fgColor="#0F2544"
            bgColor="#FFFFFF"
            marginSize={3}
          />
        </div>

        <div className="w-full text-left space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="qr-target-url"
              className="block text-xs font-medium text-slate-600"
            >
              ลิงก์หน้าแรกของเว็บแอป
            </label>
            {targetUrl !== DEFAULT_GUEST_URL ? (
              <button
                type="button"
                onClick={() => setTargetUrl(DEFAULT_GUEST_URL)}
                className="inline-flex items-center gap-1 text-xs text-[#8A6828] hover:underline cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>คืนค่าเริ่มต้น</span>
              </button>
            ) : null}
          </div>
          <input
            id="qr-target-url"
            type="url"
            value={targetUrl}
            onChange={(e) => setTargetUrl(e.target.value)}
            placeholder={DEFAULT_GUEST_URL}
            className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-[#0F2544] font-mono focus:border-[#0F2544] focus:outline-none focus:ring-2 focus:ring-[#0F2544]/15"
          />
          {!normalized.valid ? (
            <p className="text-xs text-red-600">
              รูปแบบลิงก์ไม่ถูกต้อง จึงสร้าง QR จากค่าเริ่มต้นแทน ({DEFAULT_GUEST_URL})
            </p>
          ) : normalized.autoPrefixed ? (
            <p className="text-[11px] text-slate-500">
              ลิงก์ใน QR: <span className="font-mono text-[#0F2544]">{safeQrUrl}</span>
            </p>
          ) : null}
        </div>

        <div className="w-full space-y-2.5">
          <button
            type="button"
            onClick={handleDownloadPng}
            className={`btn-tactile btn-shimmer btn-ripple min-h-[48px] w-full inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-medium text-white cursor-pointer ${
              downloaded
                ? 'copied-glow bg-[#0F766E]'
                : 'bg-[#0F2544] hover:bg-[#1B365D] active:bg-[#0A1A30]'
            }`}
          >
            {downloaded ? (
              <>
                <Check className="heritage-icon-pop w-4 h-4 shrink-0" />
                <span>ดาวน์โหลดรูป QR Code แล้ว</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4 shrink-0" />
                <span>ดาวน์โหลดรูป QR Code (PNG)</span>
              </>
            )}
          </button>

          <a
            href={safeQrUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-tactile btn-ripple btn-ripple-dark min-h-[42px] w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-[#FAFBFD] px-4 py-2 text-xs font-medium text-[#0F2544] hover:bg-[#F4F6F9] hover:border-[#B8924A]/50"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#8A6828] shrink-0" />
            <span>ทดสอบเปิดลิงก์ ({safeQrUrl.replace(/^https?:\/\//, '')})</span>
          </a>
        </div>
      </div>
    </div>
  );
}
