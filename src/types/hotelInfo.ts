export const HOTEL_INFO_CONSTRAINTS = {
  breakfastHours: { max: 80 },
  checkoutTime: { max: 80 },
  lineContact: { max: 200 },
} as const;

export interface HotelInfo {
  breakfastHours: string;
  checkoutTime: string;
  lineContact: string;
}

export const EMPTY_HOTEL_INFO: HotelInfo = {
  breakfastHours: '',
  checkoutTime: '',
  lineContact: '',
};

export function validateHotelInfoInput(input: HotelInfo): {
  valid: boolean;
  error?: string;
  sanitized?: HotelInfo;
} {
  const breakfastHours = input.breakfastHours.trim();
  const checkoutTime = input.checkoutTime.trim();
  const lineContact = input.lineContact.trim();

  if (breakfastHours.length > HOTEL_INFO_CONSTRAINTS.breakfastHours.max) {
    return {
      valid: false,
      error: `เวลาอาหารเช้าต้องไม่เกิน ${HOTEL_INFO_CONSTRAINTS.breakfastHours.max} ตัวอักษร`,
    };
  }
  if (checkoutTime.length > HOTEL_INFO_CONSTRAINTS.checkoutTime.max) {
    return {
      valid: false,
      error: `เวลาเช็กเอาต์ต้องไม่เกิน ${HOTEL_INFO_CONSTRAINTS.checkoutTime.max} ตัวอักษร`,
    };
  }
  if (lineContact.length > HOTEL_INFO_CONSTRAINTS.lineContact.max) {
    return {
      valid: false,
      error: `ลิงก์หรือ LINE ID ต้องไม่เกิน ${HOTEL_INFO_CONSTRAINTS.lineContact.max} ตัวอักษร`,
    };
  }

  if (lineContact && !buildSafeLineHref(lineContact)) {
    return {
      valid: false,
      error:
        'รูปแบบลิงก์หรือ LINE ID ไม่ถูกต้อง (ตัวอย่าง: https://lin.ee/xxxx, @yourhotel หรือ line_id)',
    };
  }

  return {
    valid: true,
    sanitized: { breakfastHours, checkoutTime, lineContact },
  };
}

/**
 * Converts common LINE link and ID formats safely into a real HTTPS universal link:
 * - https://lin.ee/xxx or https://line.me/...
 * - lin.ee/xxx or line.me/... (missing https://)
 * - line://ti/p/... (converted to https://line.me/R/ti/p/...)
 * - @official_id (LINE Official Account -> https://line.me/R/ti/p/@official_id)
 * - personal_id (personal LINE ID -> https://line.me/ti/p/~personal_id)
 * Rejects unsafe schemes (javascript:, data:, etc.).
 */
export function buildSafeLineHref(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Reject dangerous schemes explicitly
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) {
    return null;
  }

  // Convert line:// deep link into universal https://line.me/R/... link
  if (/^line:\/\//i.test(trimmed)) {
    const rest = trimmed.replace(/^line:\/\//i, '').replace(/^\/+/, '');
    if (!rest) return null;
    return `https://line.me/R/${rest}`;
  }

  // Handle full http/https URL
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.toString();
      }
      return null;
    } catch {
      return null;
    }
  }

  // Handle LINE short/domain URL pasted without https:// (e.g. lin.ee/abc or line.me/R/ti/p/@abc)
  if (/^(www\.)?(lin\.ee|line\.me|page\.line\.me)\//i.test(trimmed)) {
    try {
      const parsed = new URL(`https://${trimmed}`);
      return parsed.toString();
    } catch {
      return null;
    }
  }

  // Handle LINE Official Account starting with @ (e.g. @pbruheritage)
  if (trimmed.startsWith('@')) {
    const oaId = trimmed.slice(1).trim();
    if (/^[a-zA-Z0-9._-]+$/.test(oaId)) {
      return `https://line.me/R/ti/p/@${encodeURIComponent(oaId)}`;
    }
    return null;
  }

  // Handle personal LINE ID without @ (e.g. pbruheritage01)
  if (/^[a-zA-Z0-9._-]+$/.test(trimmed)) {
    return `https://line.me/ti/p/~${encodeURIComponent(trimmed)}`;
  }

  return null;
}
