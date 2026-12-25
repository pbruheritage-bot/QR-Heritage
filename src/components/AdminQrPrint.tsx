import { useMemo, useRef, useState } from 'react';
import { Download, RotateCcw } from 'lucide-react';
import { QRCodeCanvas, QRCodeSVG } from 'qrcode.react';

function getDefaultGuestUrl(): string {
  if (typeof window === 'undefined') return 'https://example.com';
  const url = new URL(window.location.href);
  url.searchParams.delete('admin');
  url.hash = '';
  return url.toString().replace(/\/$/, '') || url.origin;
}

export function AdminQrPrint() {
  const defaultUrl = useMemo(() => getDefaultGuestUrl(), []);
  const [targetUrl, setTargetUrl] = useState<string>(defaultUrl);
  const qrCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const safeQrUrl = targetUrl.trim() || defaultUrl;

  const handleDownloadPng = () => {
    const qrCanvas = qrCanvasRef.current;
    if (!qrCanvas) return;

    const size = 1200;
    const quietZone = 96;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, size, size);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(qrCanvas, quietZone, quietZone, size - quietZone * 2, size - quietZone * 2);

    const link = document.createElement('a');
    link.download = 'THE-PBRU-HERITAGE-WiFi-QR.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-[#0F2544]">QR Code สำหรับวางใช้งาน</h2>
        <p className="text-sm text-slate-500">
          บันทึกไฟล์รูปความละเอียดสูงสำหรับนำไปวางใน Canva หรือเอกสารซองคีย์การ์ดได้ทันที
        </p>
      </div>

      {/* Hidden high-resolution canvas dedicated to PNG download */}
      <div className="hidden" aria-hidden="true">
        <QRCodeCanvas
          ref={qrCanvasRef}
          value={safeQrUrl}
          size={1024}
          level="H"
          fgColor="#0F2544"
          bgColor="#FFFFFF"
          marginSize={0}
        />
      </div>

      <div className="max-w-md mx-auto rounded-2xl border border-slate-200 bg-white p-6 sm:p-7 flex flex-col items-center text-center space-y-5">
        <div className="p-4 rounded-2xl border border-slate-200 bg-white">
          <QRCodeSVG
            value={safeQrUrl}
            size={220}
            level="H"
            fgColor="#0F2544"
            bgColor="#FFFFFF"
            marginSize={1}
          />
        </div>

        <div className="w-full text-left">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label
              htmlFor="qr-target-url"
              className="block text-xs font-medium text-slate-600"
            >
              ลิงก์หน้าแรกของเว็บแอป
            </label>
            {targetUrl !== defaultUrl ? (
              <button
                type="button"
                onClick={() => setTargetUrl(defaultUrl)}
                className="inline-flex items-center gap-1 text-xs text-[#8F6D2E] hover:underline cursor-pointer"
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
            placeholder={defaultUrl}
            className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-[#0F2544] font-mono focus:border-[#0F2544] focus:outline-none focus:ring-2 focus:ring-[#0F2544]/15"
          />
        </div>

        <button
          type="button"
          onClick={handleDownloadPng}
          className="min-h-[48px] w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F2544] px-5 py-3 text-sm font-medium text-white hover:bg-[#1B365D] active:bg-[#0A1A30] transition-colors cursor-pointer"
        >
          <Download className="w-4 h-4 shrink-0" />
          <span>ดาวน์โหลดรูป QR Code (PNG)</span>
        </button>
      </div>
    </div>
  );
}
