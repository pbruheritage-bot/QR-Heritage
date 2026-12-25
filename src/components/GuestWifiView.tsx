import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronRight,
  ClipboardPaste,
  Copy,
  KeyRound,
  MessageCircle,
  Phone,
  RefreshCw,
  Settings,
  ShieldCheck,
  UserRound,
  Wifi,
} from 'lucide-react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import {
  HOTEL_PHONE_DISPLAY,
  HOTEL_PHONE_HREF,
  OperationType,
  db,
  handleFirestoreError,
} from '../lib/firebase';
import { EMPTY_HOTEL_INFO, type HotelInfo, buildSafeLineHref } from '../types/hotelInfo';
import {
  DEFAULT_WIFI_NETWORKS,
  type WifiNetwork,
  groupWifiNetworks,
} from '../types/wifi';
import { BrandLogo } from './BrandLogo';
import { HotelScheduleCards } from './HotelScheduleCards';

interface GuestWifiViewProps {
  onOpenAdmin: () => void;
}

type Lang = 'th' | 'en';

const COPY_DECK = {
  th: {
    subtitle: 'คู่มือช่วยเชื่อมต่ออินเทอร์เน็ตสำหรับแขกผู้เข้าพัก',
    chooseTitle: 'เลือกชื่อ Wi-Fi ที่ขึ้นบนหน้าจอมือถือของคุณ',
    chooseHint: 'แตะเลือกชื่อ Wi-Fi ด้านล่างเพื่อดูรหัสเชื่อมต่อ',
    passwordOnlyDesc: 'ต่อได้ทันที · ใช้แค่รหัสผ่าน',
    enterpriseDesc: 'เน็ตแรง · ใช้ชื่อผู้ใช้และรหัสผ่าน',
    accountsCount: (n: number) => ` (${n} บัญชี)`,
    selectedPassOnly: 'ชื่อ Wi-Fi ที่เลือก · ใช้เฉพาะรหัสผ่าน',
    selectedEnterprise: 'ชื่อ Wi-Fi ที่เลือก · ใช้ชื่อผู้ใช้และรหัสผ่าน',
    passwordLabel: 'รหัสผ่าน Wi-Fi',
    usernameShort: 'ชื่อผู้ใช้ (Username)',
    passwordShort: 'รหัสผ่าน (Password)',
    noPassword: 'ไม่มีรหัสผ่าน',
    copyPassword: 'คัดลอกรหัสผ่าน',
    copy: 'คัดลอก',
    copied: 'คัดลอกแล้ว',
    copiedUsernameToast: 'คัดลอกชื่อผู้ใช้แล้ว',
    copiedPasswordToast: 'คัดลอกรหัสผ่านแล้ว',
    copyFallbackToast: 'แตะค้างที่ข้อความด้านบนเพื่อคัดลอก',
    accountLabel: (n: number) => `บัญชีที่ ${n}`,
    enterpriseHint:
      'เลือกใช้ 1 บัญชีด้านล่าง หากบัญชีใดคนใช้งานเต็มสามารถสลับใช้บัญชีอื่นได้ทันที',
    stepsTitle: 'วิธีเชื่อมต่อแบบง่าย 3 ขั้นตอน',
    step1: 'ไปที่แอป "ตั้งค่า" (Settings) > "Wi-Fi" บนมือถือ',
    step2Prefix: 'แตะเลือกชื่อ ',
    step3PassOnly: 'กดค้างในช่องรหัสผ่านแล้วกด "วาง" จากนั้นกดเชื่อมต่อ',
    step3Enterprise: 'กดค้างในช่องแล้วกด "วาง" ชื่อผู้ใช้และรหัสผ่าน จากนั้นกดเชื่อมต่อ',
    certTip:
      'หากมือถือขึ้นหน้าต่างถามเรื่องใบรับรอง ให้กด "เชื่อถือ" (Trust) หรือ "เชื่อมต่อ" เพื่อผ่านเข้าสู่ระบบ',
    troubleshootPassOnly:
      'หากเชื่อมต่อแล้วยังใช้งานไม่ได้ ให้ลองปิดแล้วเปิด Wi-Fi ใหม่ แล้วเชื่อมต่ออีกครั้ง',
    troubleshootEnterprise:
      'หากเน็ตไม่เดิน ให้ลองปิดแล้วเปิด Wi-Fi ใหม่ หรือสลับไปใช้บัญชีอื่นด้านบน',
    backBtn: 'เลือกชื่อ Wi-Fi อื่น',
    breakfastLabel: 'อาหารเช้า',
    checkoutLabel: 'เช็กเอาต์',
    lineBtn: 'ติดต่อทาง LINE',
    callLabel: 'หากพบปัญหา',
    staffLink: 'สำหรับเจ้าหน้าที่',
    retryBtn: 'ลองโหลดใหม่',
    loadingAria: 'กำลังโหลดรายการ Wi-Fi',
  },
  en: {
    subtitle: 'Easy Wi-Fi connection guide for hotel guests',
    chooseTitle: 'Choose the Wi-Fi name shown on your phone',
    chooseHint: 'Tap a network below to view your login details',
    passwordOnlyDesc: 'Quick connect · Password only',
    enterpriseDesc: 'High speed · Username & password',
    accountsCount: (n: number) => ` (${n} accounts)`,
    selectedPassOnly: 'Selected network · Password only',
    selectedEnterprise: 'Selected network · Username & password',
    passwordLabel: 'Wi-Fi Password',
    usernameShort: 'Username',
    passwordShort: 'Password',
    noPassword: 'No password required',
    copyPassword: 'Copy password',
    copy: 'Copy',
    copied: 'Copied',
    copiedUsernameToast: 'Username copied',
    copiedPasswordToast: 'Password copied',
    copyFallbackToast: 'Long-press the text above to copy',
    accountLabel: (n: number) => `Account ${n}`,
    enterpriseHint:
      'Pick any 1 account below. If one is full, simply switch to another account.',
    stepsTitle: '3 easy steps to connect',
    step1: 'Open "Settings" > "Wi-Fi" on your phone',
    step2Prefix: 'Tap ',
    step3PassOnly: 'Long-press the password field, tap "Paste", then connect',
    step3Enterprise:
      'Long-press to "Paste" the username and password, then connect',
    certTip:
      'If your phone prompts about a certificate, tap "Trust" or "Connect" to continue.',
    troubleshootPassOnly:
      'If internet does not load, turn Wi-Fi off and back on, then reconnect.',
    troubleshootEnterprise:
      'If connection stalls, toggle Wi-Fi off/on or try another account above.',
    backBtn: 'Choose another Wi-Fi',
    breakfastLabel: 'Breakfast',
    checkoutLabel: 'Check-out',
    lineBtn: 'Chat on LINE',
    callLabel: 'Need help?',
    staffLink: 'Staff login',
    retryBtn: 'Try again',
    loadingAria: 'Loading Wi-Fi list',
  },
} as const;

const LANG_STORAGE_KEY = 'pbru-wifi-lang';

function getInitialLang(): Lang {
  if (typeof window === 'undefined') return 'th';
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'en' || saved === 'th') return saved;
  } catch {
    // Ignore storage access errors
  }
  return 'th';
}

async function copyTextSafe(text: string): Promise<boolean> {
  if (!text) return false;
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below for restricted webviews or iframes
    }
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const copied = document.execCommand('copy');
    document.body.removeChild(textarea);
    return copied;
  } catch {
    return false;
  }
}

export function GuestWifiView({ onOpenAdmin }: GuestWifiViewProps) {
  const [lang, setLang] = useState<Lang>(() => getInitialLang());
  const [networks, setNetworks] = useState<WifiNetwork[]>([]);
  const [hotelInfo, setHotelInfo] = useState<HotelInfo>(EMPTY_HOTEL_INFO);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedSsid, setSelectedSsid] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);
  const [toastMessage, setToastMessage] = useState<{ id: number; text: string } | null>(
    null,
  );

  const t = COPY_DECK[lang];

  const toggleStep = (stepNumber: number) => {
    setCompletedSteps((prev) =>
      prev.includes(stepNumber)
        ? prev.filter((item) => item !== stepNumber)
        : [...prev, stepNumber],
    );
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(10);
      } catch {
        // Ignore unsupported haptic environments
      }
    }
  };

  const handleSetLang = (next: Lang) => {
    setLang(next);
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // Ignore storage access errors
    }
  };

  const fetchGuestData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    const wifiPath = 'wifiNetworks';
    try {
      const q = query(
        collection(db, wifiPath),
        where('sortOrder', '>=', 0),
        orderBy('sortOrder', 'asc'),
        limit(50),
      );
      const snapshot = await getDocs(q);
      const items: WifiNetwork[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        return {
          id: docSnap.id,
          ssid: String(data.ssid ?? ''),
          username: String(data.username ?? ''),
          password: String(data.password ?? ''),
          sortOrder: Number(data.sortOrder ?? 0),
          createdAt: data.createdAt ?? null,
          updatedAt: data.updatedAt ?? null,
          updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : undefined,
        };
      });
      setNetworks(items.length > 0 ? items : DEFAULT_WIFI_NETWORKS);
    } catch (error) {
      setNetworks(DEFAULT_WIFI_NETWORKS);
      try {
        handleFirestoreError(error, OperationType.LIST, wifiPath);
      } catch {
        // Logged with full context
      }
    }

    try {
      const infoSnap = await getDoc(doc(db, 'settings', 'hotelInfo'));
      if (infoSnap.exists()) {
        const data = infoSnap.data();
        setHotelInfo({
          breakfastHours: String(data.breakfastHours ?? ''),
          checkoutTime: String(data.checkoutTime ?? ''),
          lineContact: String(data.lineContact ?? ''),
        });
      }
    } catch {
      // Optional hotel info stays hidden if unset or offline
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchGuestData();
  }, [fetchGuestData]);

  useEffect(() => {
    if (!copiedKey) return;
    const timer = window.setTimeout(() => setCopiedKey(null), 2400);
    return () => window.clearTimeout(timer);
  }, [copiedKey]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 2200);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const groups = useMemo(() => groupWifiNetworks(networks), [networks]);
  const selectedGroup = groups.find((g) => g.ssid === selectedSsid) ?? null;
  const lineHref = useMemo(
    () => buildSafeLineHref(hotelInfo.lineContact),
    [hotelInfo.lineContact],
  );
  const hasHotelSchedule =
    hotelInfo.breakfastHours.trim().length > 0 ||
    hotelInfo.checkoutTime.trim().length > 0;

  const handleCopy = async (key: string, value: string) => {
    const ok = await copyTextSafe(value);
    if (ok) {
      setCopiedKey(key);
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try {
          navigator.vibrate(18);
        } catch {
          // Ignore unsupported haptic environments
        }
      }
      const isUsername = key.endsWith('-username');
      setToastMessage({
        id: Date.now(),
        text: isUsername ? t.copiedUsernameToast : t.copiedPasswordToast,
      });
    } else {
      setToastMessage({
        id: Date.now(),
        text: t.copyFallbackToast,
      });
    }
  };

  const handleSelectGroup = (ssid: string) => {
    setSelectedSsid(ssid);
    setCopiedKey(null);
    setCompletedSteps([]);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackToList = () => {
    setSelectedSsid(null);
    setCopiedKey(null);
    setCompletedSteps([]);
  };

  return (
    <div className="min-h-screen flex flex-col">
      <div className="flex-1 w-full max-w-[560px] mx-auto px-4 py-6 sm:px-6 sm:py-10 flex items-start sm:items-center justify-center">
        <div className="w-full bg-white border border-slate-200/80 rounded-3xl overflow-hidden heritage-card-shadow">
          {/* Refined Deep Navy Hospitality Header (official emblem only) */}
          <header className="heritage-navy-header px-5 pt-6 pb-6 sm:px-8 sm:pt-7 sm:pb-7 text-white relative">
            {/* Top-right sliding TH / EN switch */}
            <div
              className="absolute top-4 right-4 sm:top-5 sm:right-6 grid grid-cols-2 items-center p-0.5 rounded-lg bg-white/10 border border-white/15 backdrop-blur-xs"
              role="group"
              aria-label="Language switch"
            >
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute top-0.5 bottom-0.5 left-0.5 w-[calc(50%-2px)] rounded-md bg-white shadow-xs transition-transform duration-200 ease-out ${
                  lang === 'en' ? 'translate-x-full' : 'translate-x-0'
                }`}
              />
              <button
                type="button"
                onClick={() => handleSetLang('th')}
                className={`relative z-10 min-h-[30px] min-w-[38px] px-2.5 py-1 rounded-md text-[11px] font-semibold tracking-wide transition-colors cursor-pointer whitespace-nowrap ${
                  lang === 'th'
                    ? 'text-[#0F2544]'
                    : 'text-white/80 hover:text-white'
                }`}
              >
                TH
              </button>
              <button
                type="button"
                onClick={() => handleSetLang('en')}
                className={`relative z-10 min-h-[30px] min-w-[38px] px-2.5 py-1 rounded-md text-[11px] font-semibold tracking-wide transition-colors cursor-pointer whitespace-nowrap ${
                  lang === 'en'
                    ? 'text-[#0F2544]'
                    : 'text-white/80 hover:text-white'
                }`}
              >
                EN
              </button>
            </div>

            <div className="flex flex-col items-center text-center pt-1">
              <div className="rounded-full p-1 bg-white/95 ring-2 ring-[#C9A45A]/60 shadow-sm">
                <BrandLogo size="lg" />
              </div>
              <h1
                className="mt-3.5 text-2xl sm:text-[26px] font-semibold tracking-wider text-white leading-tight"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                THE PBRU HERITAGE
              </h1>
              <div className="mt-1.5 flex items-center gap-2.5 text-[11px] tracking-[0.2em] text-[#E6CF96] uppercase">
                <span className="w-6 h-px bg-[#C9A45A]/60" aria-hidden="true" />
                <span>Wi-Fi</span>
                <span className="w-6 h-px bg-[#C9A45A]/60" aria-hidden="true" />
              </div>
              <p className="mt-2 text-xs text-slate-200/90 leading-relaxed max-w-xs">
                {t.subtitle}
              </p>
            </div>
          </header>

          {/* Subtle Metallic Gold Hairline Rule */}
          <div className="heritage-gold-rule" aria-hidden="true" />

          {/* Main Interactive Guest Content */}
          <main className="p-5 sm:p-8 flex flex-col justify-between">
            <div>
              {/* Step 1: Select Wi-Fi Group */}
              {!selectedGroup ? (
                <section className="heritage-fade-in" aria-label={t.chooseTitle}>
                  <div className="text-center sm:text-left">
                    <h2 className="text-base font-semibold text-[#0F2544]">
                      {t.chooseTitle}
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">{t.chooseHint}</p>
                  </div>

                  {loading ? (
                    <div
                      className="mt-5 space-y-3"
                      aria-busy="true"
                      aria-label={t.loadingAria}
                    >
                      {[1, 2].map((item) => (
                        <div
                          key={item}
                          className="h-[84px] rounded-2xl bg-slate-100 animate-pulse"
                        />
                      ))}
                    </div>
                  ) : loadError ? (
                    <div className="mt-5 rounded-2xl border border-slate-200 bg-[#F4F6F9] p-5 text-center">
                      <p className="text-sm text-slate-700">{loadError}</p>
                      <button
                        type="button"
                        onClick={() => void fetchGuestData()}
                        className="btn-tactile btn-ripple mt-4 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F2544] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#1B365D] cursor-pointer"
                      >
                        <RefreshCw className="w-4 h-4" />
                        <span>{t.retryBtn}</span>
                      </button>
                    </div>
                  ) : (
                    <ul className="mt-5 space-y-3.5">
                      {groups.map((group, idx) => {
                        const isPasswordOnly = group.authType === 'password-only';
                        return (
                          <li
                            key={group.ssid}
                            className="heritage-stagger"
                            style={{ animationDelay: `${idx * 70}ms` }}
                          >
                            <button
                              type="button"
                              onClick={() => handleSelectGroup(group.ssid)}
                              className="wifi-card-interactive btn-ripple btn-ripple-dark group w-full min-h-[82px] px-4 py-4 sm:px-5 rounded-2xl border border-slate-200/90 bg-white flex items-center justify-between gap-3.5 text-left hover:border-[#B8924A]/70 hover:bg-[#FAFBFD] active:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2544] cursor-pointer"
                            >
                              <div className="flex items-center gap-4 min-w-0">
                                <span
                                  className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 group-hover:-rotate-3 ${
                                    isPasswordOnly
                                      ? 'bg-[#0F2544] text-[#E6CF96]'
                                      : 'bg-[#F8F3E8] border border-[#B8924A]/30 text-[#8A6828]'
                                  }`}
                                >
                                  <Wifi className="w-5 h-5" />
                                </span>
                                <div className="min-w-0">
                                  <p className="text-[16px] font-semibold text-[#0F2544] truncate">
                                    {group.ssid}
                                  </p>
                                  <p className="mt-0.5 text-xs text-slate-500">
                                    {isPasswordOnly
                                      ? t.passwordOnlyDesc
                                      : `${t.enterpriseDesc}${
                                          group.accounts.length > 1
                                            ? t.accountsCount(group.accounts.length)
                                            : ''
                                        }`}
                                  </p>
                                </div>
                              </div>
                              <span className="w-8 h-8 rounded-full bg-slate-50 group-hover:bg-[#0F2544] group-hover:text-white flex items-center justify-center shrink-0 transition-all duration-200 group-hover:translate-x-0.5">
                                <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-white transition-colors" />
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>
              ) : selectedGroup.authType === 'password-only' ? (
                /* Step 2A: Password-Only Network (no Username, no QR Code) */
                <section className="heritage-fade-in" aria-label={selectedGroup.ssid}>
                  {selectedGroup.accounts.map((account) => {
                    const passKey = `${account.id}-password`;
                    const isCopied = copiedKey === passKey;

                    return (
                      <div key={account.id}>
                        <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-100">
                          <div className="min-w-0">
                            <p className="text-xs text-[#8A6828] font-medium">
                              {t.selectedPassOnly}
                            </p>
                            <h2 className="mt-0.5 text-xl font-semibold text-[#0F2544] break-words">
                              {account.ssid}
                            </h2>
                          </div>
                          <span className="w-11 h-11 rounded-xl bg-[#0F2544] text-[#E6CF96] flex items-center justify-center shrink-0">
                            <Wifi className="w-5 h-5" />
                          </span>
                        </div>

                        <div className="mt-5 rounded-2xl border border-[#B8924A]/30 bg-gradient-to-br from-[#F9FAFC] to-[#F4F6F9] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-xs text-slate-500">
                              <KeyRound className="w-3.5 h-3.5 text-[#8A6828]" />
                              <span>{t.passwordLabel}</span>
                            </div>
                            <p className="mt-1.5 font-mono text-xl font-semibold text-[#0F2544] tracking-wide break-all select-all tabular-nums">
                              {account.password || t.noPassword}
                            </p>
                          </div>
                          {account.password ? (
                            <button
                              type="button"
                              onClick={() => void handleCopy(passKey, account.password)}
                              className={`btn-tactile btn-shimmer btn-ripple group min-h-[46px] sm:min-w-[156px] px-4 py-2.5 rounded-xl text-sm font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
                                isCopied
                                  ? 'copied-glow bg-[#0F766E] text-white'
                                  : 'bg-[#0F2544] text-white hover:bg-[#1B365D]'
                              }`}
                            >
                              {isCopied ? (
                                <>
                                  <Check className="heritage-icon-pop w-4 h-4 shrink-0" />
                                  <span>{t.copied}</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:scale-110" />
                                  <span>{t.copyPassword}</span>
                                </>
                              )}
                            </button>
                          ) : null}
                        </div>

                        {/* 3 Interactive Tap-to-Check Steps */}
                        <div className="mt-6">
                          <h3 className="text-sm font-semibold text-[#0F2544] mb-3">
                            {t.stepsTitle}
                          </h3>
                          <ol className="space-y-2.5">
                            {[
                              {
                                num: 1,
                                label: '01',
                                content: t.step1,
                                Icon: Settings,
                              },
                              {
                                num: 2,
                                label: '02',
                                content: (
                                  <>
                                    {t.step2Prefix}
                                    <span className="font-semibold">{account.ssid}</span>
                                  </>
                                ),
                                Icon: Wifi,
                              },
                              {
                                num: 3,
                                label: '03',
                                content: t.step3PassOnly,
                                Icon: ClipboardPaste,
                              },
                            ].map(({ num, label, content, Icon }) => {
                              const done = completedSteps.includes(num);
                              return (
                                <li key={num}>
                                  <button
                                    type="button"
                                    onClick={() => toggleStep(num)}
                                    aria-pressed={done}
                                    className={`btn-tactile btn-ripple btn-ripple-dark w-full flex items-start gap-3.5 rounded-xl border p-3.5 text-left cursor-pointer ${
                                      done
                                        ? 'border-[#0F766E]/30 bg-[#F2FBF8]'
                                        : 'border-slate-100 bg-[#FAFBFD] hover:border-[#B8924A]/40'
                                    }`}
                                  >
                                    <span
                                      className={`w-8 h-8 rounded-lg text-xs font-semibold flex items-center justify-center shrink-0 tabular-nums transition-colors ${
                                        done
                                          ? 'bg-[#0F766E] text-white'
                                          : 'bg-white border border-slate-200/80 text-[#8A6828]'
                                      }`}
                                    >
                                      {done ? (
                                        <Check className="heritage-icon-pop w-4 h-4" strokeWidth={2.5} />
                                      ) : (
                                        label
                                      )}
                                    </span>
                                    <div className="pt-1 flex-1 min-w-0">
                                      <p
                                        className={`text-sm leading-snug transition-colors ${
                                          done ? 'text-[#0F766E] line-through decoration-[#0F766E]/45' : 'text-[#0F2544]'
                                        }`}
                                      >
                                        {content}
                                      </p>
                                    </div>
                                    <Icon
                                      className={`w-4 h-4 shrink-0 mt-1 transition-colors ${
                                        done ? 'text-[#0F766E]' : 'text-slate-400'
                                      }`}
                                    />
                                  </button>
                                </li>
                              );
                            })}
                          </ol>
                        </div>

                        <p className="mt-4 text-xs text-slate-500 text-center leading-relaxed">
                          {t.troubleshootPassOnly}
                        </p>
                      </div>
                    );
                  })}

                  <button
                    type="button"
                    onClick={handleBackToList}
                    className="btn-tactile btn-ripple btn-ripple-dark group mt-5 min-h-[44px] w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-[#0F2544] hover:bg-[#F4F6F9] hover:border-[#B8924A]/50 active:bg-slate-100 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4 transition-transform duration-200 group-hover:-translate-x-1" />
                    <span>{t.backBtn}</span>
                  </button>
                </section>
              ) : (
                /* Step 2B: Username + Password Network (e.g., PBRU - 5G) */
                <section className="heritage-fade-in" aria-label={selectedGroup.ssid}>
                  <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-100">
                    <div className="min-w-0">
                      <p className="text-xs text-[#8A6828] font-medium">
                        {t.selectedEnterprise}
                      </p>
                      <h2 className="mt-0.5 text-xl font-semibold text-[#0F2544] break-words">
                        {selectedGroup.ssid}
                      </h2>
                    </div>
                    <span className="w-11 h-11 rounded-xl bg-[#F8F3E8] border border-[#B8924A]/30 text-[#8A6828] flex items-center justify-center shrink-0">
                      <Wifi className="w-5 h-5" />
                    </span>
                  </div>

                  <p className="mt-3 text-sm text-slate-500 leading-relaxed">
                    {t.enterpriseHint}
                  </p>

                  {/* Account Cards */}
                  <div className="mt-4 space-y-3">
                    {selectedGroup.accounts.map((account, index) => {
                      const userKey = `${account.id}-username`;
                      const passKey = `${account.id}-password`;
                      const isUserCopied = copiedKey === userKey;
                      const isPassCopied = copiedKey === passKey;

                      return (
                        <div
                          key={account.id}
                          className="heritage-stagger rounded-2xl border border-slate-200/90 bg-white overflow-hidden"
                          style={{
                            animationDelay: `${index * 65}ms`,
                            boxShadow: '0 2px 10px -6px rgba(15, 37, 68, 0.08)',
                          }}
                        >
                          <div className="px-4 py-2.5 bg-[#FAFBFD] border-b border-slate-100 flex items-center justify-between">
                            <span className="text-xs font-semibold text-[#0F2544] tabular-nums">
                              {t.accountLabel(index + 1)}
                            </span>
                            <span className="text-[11px] text-[#8A6828] font-medium">
                              {selectedGroup.ssid}
                            </span>
                          </div>

                          <div className="divide-y divide-slate-100">
                            <div className="p-3.5 sm:px-4 flex items-center justify-between gap-3">
                              <div className="min-w-0">
                                <p className="text-xs text-slate-500 inline-flex items-center gap-1.5">
                                  <UserRound className="w-3 h-3 text-[#8A6828]" />
                                  <span>{t.usernameShort}</span>
                                </p>
                                <p className="mt-0.5 font-mono text-[15px] font-semibold text-[#0F2544] break-all select-all tabular-nums">
                                  {account.username}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => void handleCopy(userKey, account.username)}
                                className={`btn-tactile btn-shimmer btn-ripple group min-h-[42px] min-w-[106px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                                  isUserCopied
                                    ? 'copied-glow bg-[#0F766E] text-white'
                                    : 'bg-[#0F2544] text-white hover:bg-[#1B365D]'
                                }`}
                              >
                                {isUserCopied ? (
                                  <>
                                    <Check className="heritage-icon-pop w-3.5 h-3.5 shrink-0" />
                                    <span>{t.copied}</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3.5 h-3.5 shrink-0 transition-transform duration-200 group-hover:scale-110" />
                                    <span>{t.copy}</span>
                                  </>
                                )}
                              </button>
                            </div>

                            <div className="p-3.5 sm:px-4 flex items-center justify-between gap-3">
                              <div className="min-w-0">
                                <p className="text-xs text-slate-500 inline-flex items-center gap-1.5">
                                  <KeyRound className="w-3 h-3 text-[#8A6828]" />
                                  <span>{t.passwordShort}</span>
                                </p>
                                <p className="mt-0.5 font-mono text-[15px] font-semibold text-[#0F2544] break-all select-all tabular-nums">
                                  {account.password}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => void handleCopy(passKey, account.password)}
                                className={`btn-tactile btn-shimmer btn-ripple group min-h-[42px] min-w-[106px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                                  isPassCopied
                                    ? 'copied-glow bg-[#0F766E] text-white'
                                    : 'bg-[#0F2544] text-white hover:bg-[#1B365D]'
                                }`}
                              >
                                {isPassCopied ? (
                                  <>
                                    <Check className="heritage-icon-pop w-3.5 h-3.5 shrink-0" />
                                    <span>{t.copied}</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3.5 h-3.5 shrink-0 transition-transform duration-200 group-hover:scale-110" />
                                    <span>{t.copy}</span>
                                  </>
                                )}
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* 3 Interactive Tap-to-Check Steps */}
                  <div className="mt-6">
                    <h3 className="text-sm font-semibold text-[#0F2544] mb-3">
                      {t.stepsTitle}
                    </h3>
                    <ol className="space-y-2.5">
                      {[
                        {
                          num: 1,
                          label: '01',
                          content: t.step1,
                          Icon: Settings,
                        },
                        {
                          num: 2,
                          label: '02',
                          content: (
                            <>
                              {t.step2Prefix}
                              <span className="font-semibold">{selectedGroup.ssid}</span>
                            </>
                          ),
                          Icon: Wifi,
                        },
                        {
                          num: 3,
                          label: '03',
                          content: t.step3Enterprise,
                          Icon: ClipboardPaste,
                        },
                      ].map(({ num, label, content, Icon }) => {
                        const done = completedSteps.includes(num);
                        return (
                          <li key={num}>
                            <button
                              type="button"
                              onClick={() => toggleStep(num)}
                              aria-pressed={done}
                              className={`btn-tactile btn-ripple btn-ripple-dark w-full flex items-start gap-3.5 rounded-xl border p-3.5 text-left cursor-pointer ${
                                done
                                  ? 'border-[#0F766E]/30 bg-[#F2FBF8]'
                                  : 'border-slate-100 bg-[#FAFBFD] hover:border-[#B8924A]/40'
                              }`}
                            >
                              <span
                                className={`w-8 h-8 rounded-lg text-xs font-semibold flex items-center justify-center shrink-0 tabular-nums transition-colors ${
                                  done
                                    ? 'bg-[#0F766E] text-white'
                                    : 'bg-white border border-slate-200/80 text-[#8A6828]'
                                }`}
                              >
                                {done ? (
                                  <Check className="heritage-icon-pop w-4 h-4" strokeWidth={2.5} />
                                ) : (
                                  label
                                )}
                              </span>
                              <div className="pt-1 flex-1 min-w-0">
                                <p
                                  className={`text-sm leading-snug transition-colors ${
                                    done ? 'text-[#0F766E] line-through decoration-[#0F766E]/45' : 'text-[#0F2544]'
                                  }`}
                                >
                                  {content}
                                </p>
                              </div>
                              <Icon
                                className={`w-4 h-4 shrink-0 mt-1 transition-colors ${
                                  done ? 'text-[#0F766E]' : 'text-slate-400'
                                }`}
                              />
                            </button>
                          </li>
                        );
                      })}
                    </ol>
                  </div>

                  {/* Certificate Trust Note */}
                  <div className="mt-4 rounded-xl border border-[#B8924A]/35 bg-[#FBF8F1] px-3.5 py-3 flex items-start gap-2.5 text-xs text-[#0F2544] leading-relaxed">
                    <ShieldCheck className="w-4 h-4 text-[#8A6828] shrink-0 mt-0.5" />
                    <span>{t.certTip}</span>
                  </div>

                  <p className="mt-3 text-xs text-slate-500 text-center leading-relaxed">
                    {t.troubleshootEnterprise}
                  </p>

                  <button
                    type="button"
                    onClick={handleBackToList}
                    className="btn-tactile btn-ripple btn-ripple-dark group mt-5 min-h-[44px] w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-[#0F2544] hover:bg-[#F4F6F9] hover:border-[#B8924A]/50 active:bg-slate-100 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4 transition-transform duration-200 group-hover:-translate-x-1" />
                    <span>{t.backBtn}</span>
                  </button>
                </section>
              )}

              {/* Interactive Hotel Schedule Cards (live breakfast status & check-out countdown) */}
              {hasHotelSchedule ? (
                <HotelScheduleCards hotelInfo={hotelInfo} lang={lang} />
              ) : null}
            </div>

            {/* Footer: Call Button (+ optional LINE) & Quiet Staff Link */}
            <footer className="mt-7 pt-5 border-t border-slate-100">
              <div className={lineHref ? 'grid grid-cols-1 sm:grid-cols-2 gap-2.5' : ''}>
                <a
                  href={HOTEL_PHONE_HREF}
                  className="btn-tactile btn-shimmer-auto btn-ripple min-h-[56px] w-full flex flex-col items-center justify-center rounded-xl bg-[#0F2544] px-4 py-2.5 text-white hover:bg-[#1B365D] leading-tight"
                >
                  <span className="inline-flex items-center gap-1.5 text-base font-semibold tracking-wide tabular-nums">
                    <Phone className="heritage-phone-ring w-4 h-4 text-[#E6CF96] shrink-0" />
                    <span>{HOTEL_PHONE_DISPLAY}</span>
                  </span>
                  <span className="mt-0.5 text-xs text-slate-200/90 font-normal">
                    {t.callLabel}
                  </span>
                </a>
                {lineHref ? (
                  <a
                    href={lineHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-tactile btn-shimmer btn-ripple btn-ripple-dark group min-h-[56px] w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#0F766E]/30 bg-[#ECFDF5] px-4 py-3 text-sm font-medium text-[#0F766E] hover:bg-[#D1FAE5]/80"
                  >
                    <MessageCircle className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:-rotate-12 group-hover:scale-110" />
                    <span>{t.lineBtn}</span>
                  </a>
                ) : null}
              </div>

              <div className="mt-4 flex items-center justify-between text-xs text-slate-400">
                <span className="tracking-wider">THE PBRU HERITAGE</span>
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="hover:text-[#0F2544] underline-offset-4 hover:underline transition-colors cursor-pointer py-1"
                >
                  {t.staffLink}
                </button>
              </div>
            </footer>
          </main>
        </div>
      </div>

      {/* Floating Copy Confirmation Toast */}
      {toastMessage ? (
        <div
          key={toastMessage.id}
          role="status"
          aria-live="polite"
          className="fixed bottom-6 inset-x-0 z-50 flex justify-center px-4 pointer-events-none"
        >
          <div className="heritage-toast inline-flex items-center gap-2 rounded-full bg-[#0F2544] text-white border border-[#C9A45A]/50 px-4 py-2.5 text-sm font-medium shadow-lg whitespace-nowrap">
            <span className="w-5 h-5 rounded-full bg-[#0F766E] text-white flex items-center justify-center shrink-0">
              <Check className="w-3 h-3" strokeWidth={3} />
            </span>
            <span>{toastMessage.text}</span>
          </div>
        </div>
      ) : null}
    </div>
  );
}
