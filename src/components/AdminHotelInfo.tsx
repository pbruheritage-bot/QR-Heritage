import { type FormEvent, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Clock,
  ExternalLink,
  MessageCircle,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { OperationType, auth, db, handleFirestoreError } from '../lib/firebase';
import {
  EMPTY_HOTEL_INFO,
  HOTEL_INFO_CONSTRAINTS,
  type HotelInfo,
  buildSafeLineHref,
  validateHotelInfoInput,
} from '../types/hotelInfo';

export function AdminHotelInfo() {
  const [form, setForm] = useState<HotelInfo>(EMPTY_HOTEL_INFO);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  const previewLineHref = useMemo(
    () => buildSafeLineHref(form.lineContact),
    [form.lineContact],
  );

  const loadInfo = async (cancelledRef?: { current: boolean }) => {
    setLoading(true);
    setLoadError(null);
    const path = 'settings/hotelInfo';
    try {
      const snap = await getDoc(doc(db, 'settings', 'hotelInfo'));
      if (!cancelledRef?.current && snap.exists()) {
        const data = snap.data();
        setForm({
          breakfastHours: String(data.breakfastHours ?? ''),
          checkoutTime: String(data.checkoutTime ?? ''),
          lineContact: String(data.lineContact ?? ''),
        });
      }
    } catch (error) {
      if (!cancelledRef?.current) {
        setLoadError('ไม่สามารถโหลดข้อมูลโรงแรมเดิมได้ กรุณาลองโหลดใหม่ก่อนบันทึก');
      }
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch {
        // Logged with full context
      }
    } finally {
      if (!cancelledRef?.current) setLoading(false);
    }
  };

  useEffect(() => {
    const cancelledRef = { current: false };
    void loadInfo(cancelledRef);
    return () => {
      cancelledRef.current = true;
    };
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const uid = auth.currentUser?.uid;
    if (!uid) {
      setFeedback({ type: 'error', text: 'กรุณาเข้าสู่ระบบเจ้าหน้าที่ใหม่อีกครั้ง' });
      return;
    }

    const validation = validateHotelInfoInput(form);
    if (!validation.valid || !validation.sanitized) {
      setFeedback({ type: 'error', text: validation.error ?? 'ข้อมูลไม่ถูกต้อง' });
      return;
    }

    setSaving(true);
    const path = 'settings/hotelInfo';
    try {
      await setDoc(doc(db, 'settings', 'hotelInfo'), {
        ...validation.sanitized,
        updatedAt: serverTimestamp(),
        updatedBy: uid,
      });
      setForm(validation.sanitized);
      setFeedback({
        type: 'success',
        text: 'บันทึกข้อมูลโรงแรมและช่องทางติดต่อเรียบร้อยแล้ว',
      });
    } catch (error) {
      setFeedback({ type: 'error', text: 'บันทึกข้อมูลไม่สำเร็จ กรุณาลองอีกครั้ง' });
      try {
        handleFirestoreError(error, OperationType.WRITE, path);
      } catch {
        // Logged with full context
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-[#0F2544]">ข้อมูลโรงแรมและ LINE</h2>
        <p className="text-sm text-slate-500">
          ช่องใดที่กรอกไว้จะแสดงให้แขกเห็นบนหน้าเชื่อมต่อ Wi-Fi โดยอัตโนมัติ (เว้นว่างไว้หากไม่ต้องการแสดง)
        </p>
      </div>

      {feedback ? (
        <div
          role="status"
          className={`flex items-start justify-between gap-3 rounded-xl px-4 py-3 text-sm border ${
            feedback.type === 'success'
              ? 'bg-[#ECFDF5] border-[#0F766E]/20 text-[#0F766E]'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? <Check className="w-4 h-4 shrink-0" /> : null}
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="p-1 rounded hover:bg-black/5 cursor-pointer"
            aria-label="ปิดข้อความแจ้งเตือน"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : null}

      {loading ? (
        <div className="h-56 rounded-2xl bg-slate-200/70 animate-pulse" aria-busy="true" />
      ) : loadError ? (
        <div className="rounded-2xl border border-red-200 bg-red-50/70 p-6 text-center space-y-3">
          <p className="text-sm font-medium text-red-700">{loadError}</p>
          <button
            type="button"
            onClick={() => void loadInfo()}
            className="min-h-[44px] inline-flex items-center justify-center rounded-xl bg-[#0F2544] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#1B365D] transition-colors cursor-pointer"
          >
            ลองโหลดใหม่
          </button>
        </div>
      ) : (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4"
        >
          <div>
            <label
              htmlFor="hotel-breakfast"
              className="flex items-center gap-1.5 text-sm font-medium text-[#0F2544] mb-1.5"
            >
              <UtensilsCrossed className="w-4 h-4 text-[#8F6D2E]" />
              <span>เวลาอาหารเช้า</span>
            </label>
            <input
              id="hotel-breakfast"
              type="text"
              maxLength={HOTEL_INFO_CONSTRAINTS.breakfastHours.max}
              value={form.breakfastHours}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, breakfastHours: e.target.value }))
              }
              placeholder="เช่น 06:30 – 10:00 น."
              className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0F2544] placeholder:text-slate-400 focus:border-[#0F2544] focus:outline-none focus:ring-2 focus:ring-[#0F2544]/15"
            />
          </div>

          <div>
            <label
              htmlFor="hotel-checkout"
              className="flex items-center gap-1.5 text-sm font-medium text-[#0F2544] mb-1.5"
            >
              <Clock className="w-4 h-4 text-[#8F6D2E]" />
              <span>เวลาเช็กเอาต์</span>
            </label>
            <input
              id="hotel-checkout"
              type="text"
              maxLength={HOTEL_INFO_CONSTRAINTS.checkoutTime.max}
              value={form.checkoutTime}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, checkoutTime: e.target.value }))
              }
              placeholder="เช่น 12:00 น."
              className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0F2544] placeholder:text-slate-400 focus:border-[#0F2544] focus:outline-none focus:ring-2 focus:ring-[#0F2544]/15"
            />
            <p className="mt-1.5 text-xs text-slate-500">
              หากกรอกเป็นตัวเลขเวลา (เช่น <span className="font-mono">06:30 – 10:00 น.</span> และ{' '}
              <span className="font-mono">12:00 น.</span>) ระบบจะแสดงแถบสถานะและนับถอยหลังให้แขกอัตโนมัติ
            </p>
          </div>

          <div>
            <label
              htmlFor="hotel-line"
              className="flex items-center gap-1.5 text-sm font-medium text-[#0F2544] mb-1.5"
            >
              <MessageCircle className="w-4 h-4 text-[#0F766E]" />
              <span>LINE ID หรือลิงก์ LINE Official Account</span>
            </label>
            <input
              id="hotel-line"
              type="text"
              maxLength={HOTEL_INFO_CONSTRAINTS.lineContact.max}
              value={form.lineContact}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, lineContact: e.target.value }))
              }
              placeholder="วางลิงก์ https://lin.ee/xxxx, @official_id หรือ LINE ID ส่วนตัว"
              className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0F2544] placeholder:text-slate-400 focus:border-[#0F2544] focus:outline-none focus:ring-2 focus:ring-[#0F2544]/15"
            />
            <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
              รองรับทั้งลิงก์ <span className="font-mono">https://lin.ee/...</span>,{' '}
              <span className="font-mono">https://line.me/...</span>, LINE OA (ขึ้นต้นด้วย{' '}
              <span className="font-mono">@</span>) และ LINE ID ส่วนตัว (ไม่ต้องใส่{' '}
              <span className="font-mono">@</span>)
            </p>

            {form.lineContact.trim() ? (
              <div className="mt-2.5 rounded-xl bg-[#F4F6F9] border border-slate-200 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
                {previewLineHref ? (
                  <>
                    <span className="text-slate-600 truncate">
                      ลิงก์ที่จะเปิด:{' '}
                      <span className="font-mono text-[#0F2544]">{previewLineHref}</span>
                    </span>
                    <a
                      href={previewLineHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-[#0F766E] hover:underline whitespace-nowrap shrink-0"
                    >
                      <span>ทดสอบเปิดลิงก์</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </>
                ) : (
                  <span className="text-red-600 font-medium">
                    รูปแบบลิงก์หรือ LINE ID ยังไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง
                  </span>
                )}
              </div>
            ) : null}
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] w-full sm:w-auto rounded-xl bg-[#0F2544] px-6 py-2.5 text-sm font-medium text-white hover:bg-[#1B365D] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {saving ? 'กำลังบันทึก...' : 'บันทึกข้อมูลโรงแรม'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
