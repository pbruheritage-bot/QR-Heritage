import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, Clock, Phone, UtensilsCrossed } from 'lucide-react';
import { HOTEL_PHONE_DISPLAY, HOTEL_PHONE_HREF } from '../lib/firebase';
import { getBreakfastStatus, getCheckoutStatus } from '../lib/scheduleStatus';
import type { HotelInfo } from '../types/hotelInfo';

type Lang = 'th' | 'en';

interface HotelScheduleCardsProps {
  hotelInfo: HotelInfo;
  lang: Lang;
}

function formatDuration(hours: number, minutes: number, lang: Lang): string {
  if (lang === 'en') {
    if (hours > 0 && minutes > 0) return `${hours}h ${minutes}m`;
    if (hours > 0) return `${hours}h`;
    return `${Math.max(1, minutes)}m`;
  }
  if (hours > 0 && minutes > 0) return `${hours} ชม. ${minutes} นาที`;
  if (hours > 0) return `${hours} ชม.`;
  return `${Math.max(1, minutes)} นาที`;
}

export function HotelScheduleCards({ hotelInfo, lang }: HotelScheduleCardsProps) {
  const [now, setNow] = useState<Date>(() => new Date());
  const [expanded, setExpanded] = useState<'breakfast' | 'checkout' | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const hasBreakfast = hotelInfo.breakfastHours.trim().length > 0;
  const hasCheckout = hotelInfo.checkoutTime.trim().length > 0;

  const breakfastStatus = useMemo(
    () => (hasBreakfast ? getBreakfastStatus(hotelInfo.breakfastHours, now) : null),
    [hasBreakfast, hotelInfo.breakfastHours, now],
  );

  const checkoutStatus = useMemo(
    () => (hasCheckout ? getCheckoutStatus(hotelInfo.checkoutTime, now) : null),
    [hasCheckout, hotelInfo.checkoutTime, now],
  );

  if (!hasBreakfast && !hasCheckout) return null;

  const toggle = (key: 'breakfast' | 'checkout') => {
    setExpanded((prev) => (prev === key ? null : key));
  };

  return (
    <section
      aria-label={lang === 'th' ? 'ข้อมูลโรงแรม' : 'Hotel information'}
      className="mt-6 pt-5 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3"
    >
      {/* Breakfast Interactive Card */}
      {hasBreakfast ? (
        <div
          className={`schedule-card-interactive rounded-2xl border overflow-hidden ${
            breakfastStatus?.phase === 'serving'
              ? 'border-[#0F766E]/30 bg-[#F2FBF8]'
              : 'border-slate-200/80 bg-[#FAFBFD]'
          }`}
        >
          <button
            type="button"
            onClick={() => toggle('breakfast')}
            aria-expanded={expanded === 'breakfast'}
            className="btn-tactile btn-ripple btn-ripple-dark group w-full px-3.5 py-3 text-left flex flex-col gap-2 cursor-pointer"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 group-hover:-rotate-6 ${
                    breakfastStatus?.phase === 'serving'
                      ? 'bg-[#0F766E] text-white'
                      : 'bg-[#F8F3E8] text-[#8A6828]'
                  }`}
                >
                  <UtensilsCrossed className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] text-slate-500">
                    {lang === 'th' ? 'อาหารเช้า' : 'Breakfast'}
                  </p>
                  <p className="text-xs font-semibold text-[#0F2544] tabular-nums truncate">
                    {hotelInfo.breakfastHours}
                  </p>
                </div>
              </div>
              <ChevronDown
                className={`w-4 h-4 text-slate-400 shrink-0 mt-0.5 transition-transform duration-200 group-hover:text-[#0F2544] ${
                  expanded === 'breakfast' ? 'rotate-180' : ''
                }`}
              />
            </div>

            {breakfastStatus ? (
              <div className="space-y-1.5">
                <p
                  className={`text-[11px] font-medium leading-snug inline-flex items-center gap-1.5 ${
                    breakfastStatus.phase === 'serving'
                      ? 'text-[#0F766E]'
                      : 'text-slate-600'
                  }`}
                >
                  {breakfastStatus.phase === 'serving' ? (
                    <span
                      className="heritage-live-dot w-1.5 h-1.5 rounded-full bg-[#0F766E] shrink-0"
                      aria-hidden="true"
                    />
                  ) : null}
                  <span>
                    {breakfastStatus.phase === 'serving'
                      ? lang === 'th'
                        ? `กำลังเปิดให้บริการ · เหลืออีก ${formatDuration(breakfastStatus.hours, breakfastStatus.minutes, lang)}`
                        : `Serving now · ${formatDuration(breakfastStatus.hours, breakfastStatus.minutes, lang)} left`
                      : breakfastStatus.phase === 'upcoming'
                        ? lang === 'th'
                          ? `เปิดให้บริการในอีก ${formatDuration(breakfastStatus.hours, breakfastStatus.minutes, lang)}`
                          : `Opens in ${formatDuration(breakfastStatus.hours, breakfastStatus.minutes, lang)}`
                        : lang === 'th'
                          ? 'สิ้นสุดรอบวันนี้แล้ว · พบกันพรุ่งนี้เช้า'
                          : 'Ended for today · See you tomorrow'}
                  </span>
                </p>

                {breakfastStatus.phase === 'serving' ? (
                  <div className="w-full h-1.5 rounded-full bg-[#0F766E]/15 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#0F766E] transition-all duration-500"
                      style={{ width: `${breakfastStatus.progressPct}%` }}
                    />
                  </div>
                ) : null}
              </div>
            ) : null}
          </button>

          {expanded === 'breakfast' ? (
            <div className="heritage-fade-in px-3.5 pb-3 pt-1.5 text-[11px] text-slate-600 leading-relaxed border-t border-black/5">
              {lang === 'th'
                ? 'ขอให้ทุกท่านอิ่มอร่อยกับมื้อเช้าที่ THE PBRU HERITAGE หากต้องการสอบถามเพิ่มเติมสามารถติดต่อฟร้อนได้ตลอดครับ'
                : 'Enjoy your morning meal at THE PBRU HERITAGE. Please contact the front desk if you need any assistance.'}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Check-out Interactive Card */}
      {hasCheckout ? (
        <div
          className={`schedule-card-interactive rounded-2xl border overflow-hidden ${
            checkoutStatus?.phase === 'soon' || checkoutStatus?.phase === 'reached'
              ? 'border-[#B8924A]/45 bg-[#FBF8F1]'
              : 'border-slate-200/80 bg-[#FAFBFD]'
          }`}
        >
          <button
            type="button"
            onClick={() => toggle('checkout')}
            aria-expanded={expanded === 'checkout'}
            className="btn-tactile btn-ripple btn-ripple-dark group w-full px-3.5 py-3 text-left flex flex-col gap-2 cursor-pointer"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 group-hover:rotate-6 ${
                    checkoutStatus?.phase === 'soon' ||
                    checkoutStatus?.phase === 'reached'
                      ? 'bg-[#B8924A] text-white'
                      : 'bg-[#F8F3E8] text-[#8A6828]'
                  }`}
                >
                  <Clock className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] text-slate-500">
                    {lang === 'th' ? 'เช็กเอาต์' : 'Check-out'}
                  </p>
                  <p className="text-xs font-semibold text-[#0F2544] tabular-nums truncate">
                    {hotelInfo.checkoutTime}
                  </p>
                </div>
              </div>
              <ChevronDown
                className={`w-4 h-4 text-slate-400 shrink-0 mt-0.5 transition-transform duration-200 group-hover:text-[#0F2544] ${
                  expanded === 'checkout' ? 'rotate-180' : ''
                }`}
              />
            </div>

            {checkoutStatus ? (
              <div className="space-y-1.5">
                <p
                  className={`text-[11px] font-medium leading-snug inline-flex items-center gap-1.5 ${
                    checkoutStatus.phase === 'soon' ||
                    checkoutStatus.phase === 'reached'
                      ? 'text-[#8A6828]'
                      : 'text-slate-600'
                  }`}
                >
                  {checkoutStatus.phase === 'soon' ? (
                    <span
                      className="heritage-live-dot w-1.5 h-1.5 rounded-full bg-[#B8924A] shrink-0"
                      aria-hidden="true"
                    />
                  ) : null}
                  <span>
                    {checkoutStatus.phase === 'reached'
                      ? lang === 'th'
                        ? 'ถึงเวลาเช็กเอาต์แล้ว'
                        : 'Check-out time reached'
                      : checkoutStatus.phase === 'soon'
                        ? lang === 'th'
                          ? `ใกล้เวลาเช็กเอาต์ · เหลือ ${formatDuration(checkoutStatus.hours, checkoutStatus.minutes, lang)}`
                          : `Check-out in ${formatDuration(checkoutStatus.hours, checkoutStatus.minutes, lang)}`
                        : lang === 'th'
                          ? `เหลือเวลาอีก ${formatDuration(checkoutStatus.hours, checkoutStatus.minutes, lang)}`
                          : `${formatDuration(checkoutStatus.hours, checkoutStatus.minutes, lang)} remaining`}
                  </span>
                </p>

                {checkoutStatus.phase === 'soon' ? (
                  <div className="w-full h-1.5 rounded-full bg-[#B8924A]/20 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#B8924A] transition-all duration-500"
                      style={{ width: `${checkoutStatus.progressPct}%` }}
                    />
                  </div>
                ) : null}
              </div>
            ) : null}
          </button>

          {expanded === 'checkout' ? (
            <div className="heritage-fade-in px-3.5 pb-3 pt-1.5 text-[11px] text-slate-600 leading-relaxed border-t border-black/5 space-y-2">
              <p>
                {lang === 'th'
                  ? 'หากต้องการฝากกระเป๋าหรือสอบถามการเลทเช็กเอาต์ สามารถโทรแจ้งฟร้อนล่วงหน้าได้ครับ'
                  : 'Need luggage storage or late check-out? Please contact our front desk.'}
              </p>
              <a
                href={HOTEL_PHONE_HREF}
                className="btn-tactile inline-flex items-center gap-1.5 font-semibold text-[#0F2544] hover:text-[#8A6828] tabular-nums"
              >
                <Phone className="heritage-phone-ring w-3 h-3 text-[#8A6828]" />
                <span>
                  {lang === 'th'
                    ? `โทรติดต่อฟร้อน ${HOTEL_PHONE_DISPLAY}`
                    : `Call front desk ${HOTEL_PHONE_DISPLAY}`}
                </span>
              </a>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
