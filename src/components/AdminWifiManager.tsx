import { type FormEvent, useState } from 'react';
import { Check, KeyRound, Pencil, Plus, Trash2, UserRound, Wifi, X } from 'lucide-react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { OperationType, auth, db, handleFirestoreError } from '../lib/firebase';
import {
  DEFAULT_WIFI_SEED_ITEMS,
  WIFI_CONSTRAINTS,
  type WifiNetwork,
  validateWifiNetworkInput,
} from '../types/wifi';

interface AdminWifiManagerProps {
  networks: WifiNetwork[];
  loading: boolean;
  loadError?: string | null;
  onRefresh: () => Promise<void>;
}

type WifiAuthMode = 'password-only' | 'username-password';

interface FormState {
  authMode: WifiAuthMode;
  ssid: string;
  username: string;
  password: string;
  sortOrder: string;
}

export function AdminWifiManager({
  networks,
  loading,
  loadError = null,
  onRefresh,
}: AdminWifiManagerProps) {
  const getNextSortOrder = () => {
    const maxSort = networks.reduce((max, item) => Math.max(max, item.sortOrder), 0);
    return String(Math.min(WIFI_CONSTRAINTS.sortOrder.max, maxSort + 1));
  };

  const [form, setForm] = useState<FormState>({
    authMode: 'username-password',
    ssid: '',
    username: '',
    password: '',
    sortOrder: '1',
  });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  const openAddForm = () => {
    setEditingId(null);
    setForm({
      authMode: 'password-only',
      ssid: '',
      username: '',
      password: '',
      sortOrder: getNextSortOrder(),
    });
    setFeedback(null);
    setFormOpen(true);
  };

  const openEditForm = (network: WifiNetwork) => {
    const hasUsername = network.username.trim().length > 0;
    setEditingId(network.id);
    setForm({
      authMode: hasUsername ? 'username-password' : 'password-only',
      ssid: network.ssid,
      username: network.username,
      password: network.password,
      sortOrder: String(network.sortOrder),
    });
    setFeedback(null);
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditingId(null);
    setFeedback(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const uid = auth.currentUser?.uid;
    if (!uid) {
      setFeedback({ type: 'error', text: 'กรุณาเข้าสู่ระบบเจ้าหน้าที่ใหม่อีกครั้ง' });
      return;
    }

    const effectiveUsername = form.authMode === 'password-only' ? '' : form.username;

    if (form.authMode === 'username-password' && effectiveUsername.trim().length === 0) {
      setFeedback({
        type: 'error',
        text: 'กรุณากรอกชื่อผู้ใช้ หรือเปลี่ยนประเภทเป็น "ใช้เฉพาะรหัสผ่าน"',
      });
      return;
    }

    if (form.sortOrder.trim() === '') {
      setFeedback({ type: 'error', text: 'กรุณาระบุลำดับการแสดงผล' });
      return;
    }

    const validation = validateWifiNetworkInput({
      ssid: form.ssid,
      username: effectiveUsername,
      password: form.password,
      sortOrder: Number(form.sortOrder),
    });

    if (!validation.valid || !validation.sanitized) {
      setFeedback({ type: 'error', text: validation.error ?? 'ข้อมูลไม่ถูกต้อง' });
      return;
    }

    setSaving(true);
    const path = 'wifiNetworks';
    try {
      if (editingId) {
        await updateDoc(doc(db, path, editingId), {
          ...validation.sanitized,
          updatedAt: serverTimestamp(),
          updatedBy: uid,
        });
        setFeedback({ type: 'success', text: 'บันทึกการแก้ไขรายการ Wi-Fi เรียบร้อยแล้ว' });
      } else {
        await addDoc(collection(db, path), {
          ...validation.sanitized,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          updatedBy: uid,
        });
        setFeedback({ type: 'success', text: 'เพิ่มรายการ Wi-Fi ใหม่เรียบร้อยแล้ว' });
      }
      setFormOpen(false);
      setEditingId(null);
      await onRefresh();
    } catch (error) {
      setFeedback({
        type: 'error',
        text: 'บันทึกข้อมูลไม่สำเร็จ กรุณาตรวจสอบสิทธิ์การใช้งานและลองใหม่อีกครั้ง',
      });
      try {
        handleFirestoreError(
          error,
          editingId ? OperationType.UPDATE : OperationType.CREATE,
          editingId ? `${path}/${editingId}` : path,
        );
      } catch {
        // Logged with full context
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    setFeedback(null);
    const path = `wifiNetworks/${id}`;
    try {
      await deleteDoc(doc(db, 'wifiNetworks', id));
      setConfirmDeleteId(null);
      if (editingId === id) {
        setEditingId(null);
        setFormOpen(false);
      }
      setFeedback({ type: 'success', text: 'ลบรายการ Wi-Fi เรียบร้อยแล้ว' });
      await onRefresh();
    } catch (error) {
      setFeedback({ type: 'error', text: 'ไม่สามารถลบรายการได้ กรุณาลองอีกครั้ง' });
      try {
        handleFirestoreError(error, OperationType.DELETE, path);
      } catch {
        // Logged with full context
      }
    } finally {
      setDeletingId(null);
    }
  };

  const handleSeedDefaults = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) {
      setFeedback({ type: 'error', text: 'กรุณาเข้าสู่ระบบเจ้าหน้าที่ใหม่อีกครั้ง' });
      return;
    }
    setSeeding(true);
    setFeedback(null);
    try {
      const batch = writeBatch(db);
      for (const item of DEFAULT_WIFI_SEED_ITEMS) {
        const ref = doc(collection(db, 'wifiNetworks'));
        batch.set(ref, {
          ...item,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          updatedBy: uid,
        });
      }
      await batch.commit();
      setFeedback({
        type: 'success',
        text: 'บันทึกค่าเริ่มต้น (PBRU Wifi และ PBRU - 5G ทั้ง 4 บัญชี) เรียบร้อยแล้ว',
      });
      await onRefresh();
    } catch (error) {
      setFeedback({ type: 'error', text: 'ไม่สามารถบันทึกค่าเริ่มต้นได้ กรุณาลองอีกครั้ง' });
      try {
        handleFirestoreError(error, OperationType.WRITE, 'wifiNetworks');
      } catch {
        // Logged with full context
      }
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#0F2544]">จัดการรายการ Wi-Fi</h2>
          <p className="text-sm text-slate-500">
            รองรับทั้งแบบใช้เฉพาะรหัสผ่าน และแบบใช้ชื่อผู้ใช้ + รหัสผ่าน
          </p>
        </div>
        <button
          type="button"
          onClick={openAddForm}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F2544] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1B365D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>เพิ่มรายการ Wi-Fi</span>
        </button>
      </div>

      {/* Feedback Banner */}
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
            {feedback.type === 'success' ? (
              <Check className="w-4 h-4 shrink-0" />
            ) : null}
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

      {/* Add / Edit Form */}
      {formOpen ? (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4"
        >
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h3 className="text-base font-semibold text-[#0F2544]">
              {editingId ? 'แก้ไขรายการ Wi-Fi' : 'เพิ่มรายการ Wi-Fi ใหม่'}
            </h3>
            <button
              type="button"
              onClick={closeForm}
              className="p-2 -mr-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              aria-label="ปิดแบบฟอร์ม"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Auth Type Selector */}
          <div>
            <p className="text-sm font-medium text-[#0F2544] mb-2">ประเภทการเข้าสู่ระบบ</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() =>
                  setForm((prev) => ({
                    ...prev,
                    authMode: 'password-only',
                    username: '',
                  }))
                }
                className={`min-h-[44px] px-4 py-2.5 rounded-xl border text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  form.authMode === 'password-only'
                    ? 'border-[#0F2544] bg-[#0F2544] text-white'
                    : 'border-slate-200 bg-[#F4F6F9] text-slate-700 hover:border-slate-300'
                }`}
              >
                <KeyRound className="w-4 h-4 shrink-0" />
                <span>ใช้เฉพาะรหัสผ่าน</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setForm((prev) => ({ ...prev, authMode: 'username-password' }))
                }
                className={`min-h-[44px] px-4 py-2.5 rounded-xl border text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  form.authMode === 'username-password'
                    ? 'border-[#0F2544] bg-[#0F2544] text-white'
                    : 'border-slate-200 bg-[#F4F6F9] text-slate-700 hover:border-slate-300'
                }`}
              >
                <UserRound className="w-4 h-4 shrink-0" />
                <span>ชื่อผู้ใช้ + รหัสผ่าน</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label
                htmlFor="wifi-ssid"
                className="block text-sm font-medium text-[#0F2544] mb-1.5"
              >
                ชื่อ Wi-Fi <span className="text-red-600">*</span>
              </label>
              <input
                id="wifi-ssid"
                type="text"
                required
                maxLength={WIFI_CONSTRAINTS.ssid.max}
                value={form.ssid}
                onChange={(e) => setForm((prev) => ({ ...prev, ssid: e.target.value }))}
                placeholder={
                  form.authMode === 'password-only'
                    ? 'เช่น PBRU Wifi'
                    : 'เช่น PBRU - 5G (ชื่อเดียวกันจะรวมกลุ่มให้อัตโนมัติ)'
                }
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0F2544] placeholder:text-slate-400 focus:border-[#0F2544] focus:outline-none focus:ring-2 focus:ring-[#0F2544]/15"
              />
            </div>

            {form.authMode === 'username-password' ? (
              <div>
                <label
                  htmlFor="wifi-username"
                  className="block text-sm font-medium text-[#0F2544] mb-1.5"
                >
                  ชื่อผู้ใช้ (Username) <span className="text-red-600">*</span>
                </label>
                <input
                  id="wifi-username"
                  type="text"
                  required
                  maxLength={WIFI_CONSTRAINTS.username.max}
                  value={form.username}
                  onChange={(e) => setForm((prev) => ({ ...prev, username: e.target.value }))}
                  placeholder="เช่น pbruhotel827"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm text-[#0F2544] placeholder:font-sans placeholder:text-slate-400 focus:border-[#0F2544] focus:outline-none focus:ring-2 focus:ring-[#0F2544]/15"
                />
              </div>
            ) : null}

            <div className={form.authMode === 'password-only' ? 'sm:col-span-2' : ''}>
              <label
                htmlFor="wifi-password"
                className="block text-sm font-medium text-[#0F2544] mb-1.5"
              >
                รหัสผ่าน (Password)
              </label>
              <input
                id="wifi-password"
                type="text"
                maxLength={WIFI_CONSTRAINTS.password.max}
                value={form.password}
                onChange={(e) => setForm((prev) => ({ ...prev, password: e.target.value }))}
                placeholder={
                  form.authMode === 'password-only'
                    ? 'เช่น pbru100yUP@35'
                    : 'เช่น 20232566'
                }
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm text-[#0F2544] placeholder:font-sans placeholder:text-slate-400 focus:border-[#0F2544] focus:outline-none focus:ring-2 focus:ring-[#0F2544]/15"
              />
            </div>

            <div className="sm:max-w-[180px]">
              <label
                htmlFor="wifi-sort"
                className="block text-sm font-medium text-[#0F2544] mb-1.5"
              >
                ลำดับการแสดงผล
              </label>
              <input
                id="wifi-sort"
                type="number"
                min={WIFI_CONSTRAINTS.sortOrder.min}
                max={WIFI_CONSTRAINTS.sortOrder.max}
                step={1}
                required
                value={form.sortOrder}
                onChange={(e) => setForm((prev) => ({ ...prev, sortOrder: e.target.value }))}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0F2544] tabular-nums focus:border-[#0F2544] focus:outline-none focus:ring-2 focus:ring-[#0F2544]/15"
              />
            </div>
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={closeForm}
              className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] rounded-xl bg-[#0F2544] px-6 py-2.5 text-sm font-medium text-white hover:bg-[#1B365D] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {saving ? 'กำลังบันทึก...' : editingId ? 'บันทึกการแก้ไข' : 'เพิ่มรายการ'}
            </button>
          </div>
        </form>
      ) : null}

      {/* Networks List */}
      {loading ? (
        <div className="space-y-3" aria-busy="true">
          {[1, 2].map((i) => (
            <div key={i} className="h-20 rounded-2xl bg-slate-200/70 animate-pulse" />
          ))}
        </div>
      ) : loadError ? (
        <div className="rounded-2xl border border-red-200 bg-red-50/70 p-6 text-center space-y-3">
          <p className="text-sm font-medium text-red-700">{loadError}</p>
          <button
            type="button"
            onClick={() => void onRefresh()}
            className="min-h-[44px] inline-flex items-center justify-center rounded-xl bg-[#0F2544] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#1B365D] transition-colors cursor-pointer"
          >
            ลองโหลดใหม่
          </button>
        </div>
      ) : networks.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <Wifi className="w-8 h-8 text-[#8F6D2E] mx-auto mb-3" />
          <p className="text-base font-medium text-[#0F2544]">
            ยังไม่ได้บันทึกข้อมูลในฐานข้อมูล
          </p>
          <p className="mt-1 text-sm text-slate-500 leading-relaxed">
            หน้าแขกจะแสดงค่าเริ่มต้น (PBRU Wifi และ PBRU - 5G ทั้ง 4 บัญชี) ให้อัตโนมัติอยู่แล้ว
            หรือกดปุ่มด้านล่างเพื่อบันทึกเข้าฐานข้อมูลสำหรับแก้ไขภายหลัง
          </p>
          <div className="mt-5 flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              disabled={seeding}
              onClick={() => void handleSeedDefaults()}
              className="min-h-[44px] w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F2544] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#1B365D] disabled:opacity-60 transition-colors cursor-pointer"
            >
              <span>
                {seeding ? 'กำลังบันทึก...' : 'บันทึกค่าเริ่มต้นโรงแรม (5 รายการ)'}
              </span>
            </button>
            <button
              type="button"
              onClick={openAddForm}
              className="min-h-[44px] w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-medium text-[#0F2544] hover:bg-[#F4F6F9] transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>เพิ่มรายการเอง</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white divide-y divide-slate-100 overflow-hidden">
          {networks.map((network) => {
            const isPasswordOnly = network.username.trim().length === 0;
            return (
              <div
                key={network.id}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
              >
                <div className="min-w-0 flex items-start gap-3.5">
                  <span
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      isPasswordOnly
                        ? 'bg-[#0F2544] text-white'
                        : 'bg-[#B8924A]/15 text-[#8F6D2E]'
                    }`}
                  >
                    <Wifi className="w-5 h-5" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-[15px] font-semibold text-[#0F2544] break-all">
                        {network.ssid}
                      </p>
                      <span className="text-xs text-slate-400">
                        · {isPasswordOnly ? 'เฉพาะรหัสผ่าน' : 'ชื่อผู้ใช้ + รหัสผ่าน'} · ลำดับ{' '}
                        <span className="tabular-nums">{network.sortOrder}</span>
                      </span>
                    </div>
                    <div className="mt-1.5 flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4 text-xs text-slate-600">
                      {!isPasswordOnly ? (
                        <span>
                          ชื่อผู้ใช้:{' '}
                          <span className="font-mono text-[#0F2544] font-medium">
                            {network.username}
                          </span>
                        </span>
                      ) : null}
                      <span>
                        รหัสผ่าน:{' '}
                        <span className="font-mono text-[#0F2544] font-medium">
                          {network.password || '—'}
                        </span>
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 sm:shrink-0 pl-[54px] sm:pl-0">
                  {confirmDeleteId === network.id ? (
                    <>
                      <button
                        type="button"
                        disabled={deletingId === network.id}
                        onClick={() => void handleDelete(network.id)}
                        className="min-h-[40px] px-3.5 py-2 rounded-xl bg-red-600 text-white text-xs font-medium hover:bg-red-700 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {deletingId === network.id ? 'กำลังลบ...' : 'ยืนยันลบ'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-600 text-xs font-medium hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        ยกเลิก
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => openEditForm(network)}
                        className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-[#0F2544] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#F4F6F9] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>แก้ไข</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(network.id)}
                        className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-red-600 text-xs font-medium inline-flex items-center gap-1.5 hover:bg-red-50 hover:border-red-200 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>ลบ</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
