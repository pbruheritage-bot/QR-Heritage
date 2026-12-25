import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Delete,
  Info,
  Lock,
  LogOut,
  QrCode,
  ShieldAlert,
  Wifi,
} from 'lucide-react';
import {
  type User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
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
  ADMIN_BOOTSTRAP_EMAIL,
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from '../lib/firebase';
import type { WifiNetwork } from '../types/wifi';
import { AdminHotelInfo } from './AdminHotelInfo';
import { AdminQrPrint } from './AdminQrPrint';
import { AdminWifiManager } from './AdminWifiManager';
import { BrandLogo } from './BrandLogo';

interface AdminViewProps {
  onBackToGuest: () => void;
}

type AdminTab = 'wifi' | 'info' | 'qr';

const STAFF_PIN = '2544';
const PIN_LENGTH = 4;
const KEYPAD_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

export function AdminView({ onBackToGuest }: AdminViewProps) {
  const [pinUnlocked, setPinUnlocked] = useState(false);
  const [pinValue, setPinValue] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [pinErrorCount, setPinErrorCount] = useState(0);
  const pinInputRef = useRef<HTMLInputElement | null>(null);
  const pinTimerRef = useRef<number | null>(null);

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdminUser, setIsAdminUser] = useState(false);
  const [checkingRole, setCheckingRole] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [tab, setTab] = useState<AdminTab>('wifi');
  const [networks, setNetworks] = useState<WifiNetwork[]>([]);
  const [loadingNetworks, setLoadingNetworks] = useState(false);
  const [networksLoadError, setNetworksLoadError] = useState<string | null>(null);

  const clearPendingPinCheck = useCallback(() => {
    if (pinTimerRef.current !== null) {
      window.clearTimeout(pinTimerRef.current);
      pinTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearPendingPinCheck, [clearPendingPinCheck]);

  const verifyPin = useCallback(
    (candidate: string) => {
      clearPendingPinCheck();
      if (candidate === STAFF_PIN) {
        setPinError(null);
        setPinValue('');
        setPinUnlocked(true);
      } else {
        setPinError('รหัสไม่ถูกต้อง กรุณาลองใหม่');
        setPinErrorCount((c) => c + 1);
        setPinValue('');
        pinInputRef.current?.focus();
      }
    },
    [clearPendingPinCheck],
  );

  const handlePinChange = (raw: string) => {
    clearPendingPinCheck();
    const digits = raw.replace(/\D/g, '').slice(0, PIN_LENGTH);
    setPinValue(digits);
    if (pinError && digits.length > 0) {
      setPinError(null);
    }
    if (digits.length === PIN_LENGTH) {
      pinTimerRef.current = window.setTimeout(() => verifyPin(digits), 120);
    }
  };

  const handleKeypadDigit = (digit: string) => {
    if (pinValue.length >= PIN_LENGTH) return;
    handlePinChange(pinValue + digit);
  };

  const handleKeypadBackspace = () => {
    clearPendingPinCheck();
    setPinValue((prev) => prev.slice(0, -1));
  };

  const handlePinSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (pinValue.length === 0) return;
    verifyPin(pinValue);
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    let cancelled = false;

    const verifyAdmin = async () => {
      if (!authReady || !pinUnlocked) return;
      if (!user) {
        setIsAdminUser(false);
        setCheckingRole(false);
        return;
      }

      if (!user.emailVerified) {
        setIsAdminUser(false);
        setCheckingRole(false);
        return;
      }

      if (user.email?.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL.toLowerCase()) {
        setIsAdminUser(true);
        setCheckingRole(false);
        return;
      }

      setCheckingRole(true);
      try {
        const adminDoc = await getDoc(doc(db, 'admins', user.uid));
        if (!cancelled) {
          setIsAdminUser(adminDoc.exists());
        }
      } catch {
        if (!cancelled) {
          setIsAdminUser(false);
        }
      } finally {
        if (!cancelled) {
          setCheckingRole(false);
        }
      }
    };

    void verifyAdmin();
    return () => {
      cancelled = true;
    };
  }, [authReady, pinUnlocked, user]);

  const fetchNetworks = useCallback(async () => {
    setLoadingNetworks(true);
    setNetworksLoadError(null);
    const path = 'wifiNetworks';
    try {
      const q = query(
        collection(db, path),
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
      setNetworks(items);
    } catch (error) {
      setNetworksLoadError('ไม่สามารถโหลดรายการ Wi-Fi จากฐานข้อมูลได้ กรุณาลองใหม่อีกครั้ง');
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Logged with full context
      }
    } finally {
      setLoadingNetworks(false);
    }
  }, []);

  useEffect(() => {
    if (pinUnlocked && authReady && user && isAdminUser) {
      void fetchNetworks();
    }
  }, [pinUnlocked, authReady, user, isAdminUser, fetchNetworks]);

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code: unknown }).code)
          : '';
      if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        setAuthError('เข้าสู่ระบบไม่สำเร็จ กรุณาลองอีกครั้ง');
      }
    } finally {
      setSigningIn(false);
    }
  };

  // Lock PIN screen and sign out so next entry always asks for PIN again
  const handleLogoutAndLock = async () => {
    clearPendingPinCheck();
    setPinUnlocked(false);
    setPinValue('');
    setPinError(null);
    setAuthError(null);
    setIsAdminUser(false);
    setCheckingRole(false);
    setNetworksLoadError(null);
    setTab('wifi');
    setNetworks([]);
    try {
      await signOut(auth);
    } catch {
      // Ignore sign-out errors while ensuring PIN lock is engaged
    }
  };

  // 1) Mandatory 4-digit PIN lock screen (always shown first)
  if (!pinUnlocked) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-sm bg-white border border-slate-200/80 rounded-3xl overflow-hidden heritage-card-shadow">
          <div className="heritage-navy-header px-6 py-6 text-center text-white">
            <div className="flex justify-center">
              <div className="rounded-full p-1 bg-white/95 ring-2 ring-[#C9A45A]/60 shadow-sm">
                <BrandLogo size="lg" />
              </div>
            </div>
            <h1 className="mt-3.5 text-lg font-semibold text-white inline-flex items-center justify-center gap-2">
              <Lock className="w-4 h-4 text-[#E6CF96]" />
              <span>สำหรับเจ้าหน้าที่</span>
            </h1>
            <p className="mt-1 text-xs text-slate-200/90">
              กรุณากรอกรหัส PIN 4 หลักเพื่อเข้าใช้งาน
            </p>
          </div>
          <div className="heritage-gold-rule" aria-hidden="true" />

          <div className="p-6 sm:p-7 text-center">

            <form onSubmit={handlePinSubmit} className="mt-5">
              {/* Visual 4-digit PIN dots */}
              <div
                key={pinError ? `pin-error-${pinErrorCount}` : 'pin-ok'}
                className={`flex items-center justify-center gap-3 cursor-text ${
                  pinError ? 'heritage-shake' : ''
                }`}
                onClick={() => pinInputRef.current?.focus()}
              >
                {Array.from({ length: PIN_LENGTH }).map((_, index) => {
                  const filled = index < pinValue.length;
                  return (
                    <div
                      key={index}
                      className={`w-12 h-14 rounded-xl border flex items-center justify-center text-2xl font-semibold transition-all duration-150 ${
                        pinError
                          ? 'border-red-300 bg-red-50/60 text-red-600'
                          : filled
                            ? 'border-[#0F2544] bg-[#0F2544]/5 text-[#0F2544] scale-[1.03]'
                            : 'border-slate-200 bg-[#F4F6F9] text-slate-300'
                      }`}
                    >
                      {filled ? (
                        <span className="heritage-icon-pop inline-block">•</span>
                      ) : null}
                    </div>
                  );
                })}
              </div>

              {/* Real keyboard input (accessible + works with desktop keyboards) */}
              <input
                ref={pinInputRef}
                type="password"
                inputMode="numeric"
                autoComplete="off"
                maxLength={PIN_LENGTH}
                value={pinValue}
                onChange={(e) => handlePinChange(e.target.value)}
                aria-label="รหัส PIN 4 หลัก"
                className="sr-only"
                autoFocus
              />

              {/* Error feedback */}
              <div className="min-h-[24px] mt-3 flex items-center justify-center">
                {pinError ? (
                  <p role="alert" className="text-sm font-medium text-red-600">
                    {pinError}
                  </p>
                ) : null}
              </div>

              {/* Clean numeric keypad for effortless mobile entry */}
              <div className="mt-3 grid grid-cols-3 gap-2.5">
                {KEYPAD_KEYS.map((digit) => (
                  <button
                    key={digit}
                    type="button"
                    onClick={() => handleKeypadDigit(digit)}
                    className="btn-tactile min-h-[52px] rounded-xl border border-slate-200 bg-white text-lg font-medium text-[#0F2544] hover:bg-[#F4F6F9] hover:border-[#B8924A]/50 tabular-nums cursor-pointer"
                  >
                    {digit}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={onBackToGuest}
                  className="btn-tactile min-h-[52px] rounded-xl border border-transparent text-xs font-medium text-slate-500 hover:text-[#0F2544] hover:bg-[#F4F6F9] cursor-pointer"
                >
                  กลับ
                </button>
                <button
                  type="button"
                  onClick={() => handleKeypadDigit('0')}
                  className="btn-tactile min-h-[52px] rounded-xl border border-slate-200 bg-white text-lg font-medium text-[#0F2544] hover:bg-[#F4F6F9] hover:border-[#B8924A]/50 tabular-nums cursor-pointer"
                >
                  0
                </button>
                <button
                  type="button"
                  onClick={handleKeypadBackspace}
                  aria-label="ลบตัวเลข"
                  className="btn-tactile min-h-[52px] rounded-xl border border-transparent text-slate-600 hover:text-[#0F2544] hover:bg-[#F4F6F9] inline-flex items-center justify-center cursor-pointer"
                >
                  <Delete className="w-5 h-5" />
                </button>
              </div>
            </form>

            <button
              type="button"
              onClick={onBackToGuest}
              className="mt-5 min-h-[44px] w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-[#F4F6F9] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>กลับหน้าแขก</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 2) Loading auth gate after PIN unlock
  if (!authReady || checkingRole) {
    return (
      <div className="min-h-screen bg-[#F4F6F9] flex items-center justify-center p-6">
        <div className="text-sm text-slate-500">กำลังตรวจสอบสิทธิ์เจ้าหน้าที่...</div>
      </div>
    );
  }

  // 3) Verified Google sign-in step for database write access
  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md bg-white border border-slate-200/80 rounded-3xl overflow-hidden heritage-card-shadow">
          <div className="heritage-navy-header px-6 py-7 text-center text-white">
            <div className="flex justify-center">
              <div className="rounded-full p-1 bg-white/95 ring-2 ring-[#C9A45A]/60 shadow-sm">
                <BrandLogo size="lg" />
              </div>
            </div>
            <h1
              className="mt-3.5 text-2xl font-semibold tracking-wider text-white"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              THE PBRU HERITAGE
            </h1>
            <p className="mt-1 text-xs font-medium text-[#E6CF96]">
              ยืนยันบัญชีผู้ดูแลระบบ
            </p>
          </div>
          <div className="heritage-gold-rule" aria-hidden="true" />
          <div className="p-6 sm:p-8 text-center">
            <p className="text-sm text-slate-600 leading-relaxed">
              รหัส PIN ถูกต้องแล้ว กรุณาเข้าสู่ระบบด้วยบัญชี Google ของโรงแรมเพื่อเพิ่ม แก้ไข หรือลบข้อมูลในฐานข้อมูลได้อย่างปลอดภัย
            </p>

            {authError ? (
              <p className="mt-4 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm text-red-700">
                {authError}
              </p>
            ) : null}

            <button
              type="button"
              disabled={signingIn}
              onClick={() => void handleSignIn()}
              className="btn-tactile btn-shimmer btn-ripple mt-6 min-h-[48px] w-full inline-flex items-center justify-center gap-2.5 rounded-xl bg-[#0F2544] px-5 py-3 text-sm font-medium text-white hover:bg-[#1B365D] disabled:opacity-60 cursor-pointer"
            >
              <span>{signingIn ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบด้วย Google'}</span>
            </button>

            <div className="mt-3 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onBackToGuest}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-[#F4F6F9] transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>กลับหน้าแขก</span>
              </button>
              <button
                type="button"
                onClick={() => void handleLogoutAndLock()}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-[#F4F6F9] transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>ออกจากระบบ</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 4) Signed in with non-admin Google account
  if (!isAdminUser) {
    return (
      <div className="min-h-screen bg-[#F4F6F9] flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 text-center">
          <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="mt-4 text-lg font-semibold text-[#0F2544]">
            บัญชีนี้ไม่มีสิทธิ์จัดการระบบ
          </h1>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            คุณเข้าสู่ระบบด้วย <span className="font-medium text-[#0F2544]">{user.email}</span>{' '}
            ซึ่งยังไม่ได้รับสิทธิ์เจ้าหน้าที่ กรุณาเปลี่ยนไปใช้บัญชีผู้ดูแลโรงแรม
          </p>
          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => void handleLogoutAndLock()}
              className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F2544] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1B365D] transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>ออกจากระบบ</span>
            </button>
            <button
              type="button"
              onClick={onBackToGuest}
              className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-[#F4F6F9] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>กลับหน้าแขก</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 5) Unlocked Admin Workspace
  return (
    <div className="min-h-screen">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200/80">
        <div className="h-0.5 w-full heritage-gold-rule" aria-hidden="true" />
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <BrandLogo size="sm" />
            <span
              className="text-lg font-semibold text-[#0F2544] whitespace-nowrap shrink-0 truncate"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              THE PBRU HERITAGE
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onBackToGuest}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-medium text-[#0F2544] hover:bg-[#F4F6F9] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>กลับหน้าแขก</span>
            </button>
            <button
              type="button"
              onClick={() => void handleLogoutAndLock()}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-medium text-slate-700 hover:text-[#0F2544] hover:bg-slate-100 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              title="ออกจากระบบและล็อครหัส PIN"
            >
              <LogOut className="w-4 h-4" />
              <span>ออกจากระบบ</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {/* Workspace Toolbar / Tabs */}
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-xl self-start overflow-x-auto max-w-full">
            <button
              type="button"
              onClick={() => setTab('wifi')}
              className={`min-h-[40px] px-3.5 py-2 rounded-lg text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                tab === 'wifi'
                  ? 'bg-[#0F2544] text-white'
                  : 'text-slate-600 hover:text-[#0F2544]'
              }`}
            >
              <Wifi className="w-4 h-4" />
              <span>รายการ Wi-Fi</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('info')}
              className={`min-h-[40px] px-3.5 py-2 rounded-lg text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                tab === 'info'
                  ? 'bg-[#0F2544] text-white'
                  : 'text-slate-600 hover:text-[#0F2544]'
              }`}
            >
              <Info className="w-4 h-4" />
              <span>ข้อมูลโรงแรม</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('qr')}
              className={`min-h-[40px] px-3.5 py-2 rounded-lg text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                tab === 'qr'
                  ? 'bg-[#0F2544] text-white'
                  : 'text-slate-600 hover:text-[#0F2544]'
              }`}
            >
              <QrCode className="w-4 h-4" />
              <span>QR Code</span>
            </button>
          </div>

          <p className="text-xs text-slate-500 truncate">{user.email}</p>
        </div>

        {tab === 'wifi' ? (
          <AdminWifiManager
            networks={networks}
            loading={loadingNetworks}
            loadError={networksLoadError}
            onRefresh={fetchNetworks}
          />
        ) : tab === 'info' ? (
          <AdminHotelInfo />
        ) : (
          <AdminQrPrint />
        )}
      </main>
    </div>
  );
}
