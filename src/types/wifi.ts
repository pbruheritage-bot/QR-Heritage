import type { Timestamp } from 'firebase/firestore';

export const WIFI_CONSTRAINTS = {
  ssid: { min: 1, max: 64 },
  username: { min: 0, max: 128 },
  password: { min: 0, max: 128 },
  sortOrder: { min: 0, max: 10000 },
} as const;

export interface WifiNetwork {
  id: string;
  ssid: string;
  username: string;
  password: string;
  sortOrder: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
  updatedBy?: string;
}

export interface WifiNetworkInput {
  ssid: string;
  username: string;
  password: string;
  sortOrder: number;
}

export interface WifiGroup {
  ssid: string;
  authType: 'password-only' | 'username-password';
  accounts: WifiNetwork[];
  minSortOrder: number;
}

export interface ValidationResult {
  valid: boolean;
  error?: string;
  sanitized?: WifiNetworkInput;
}

export const DEFAULT_WIFI_SEED_ITEMS: WifiNetworkInput[] = [
  {
    ssid: 'PBRU Wifi',
    username: '',
    password: 'pbru100yUP@35',
    sortOrder: 1,
  },
  {
    ssid: 'PBRU - 5G',
    username: 'pbruhotel827',
    password: '20232566',
    sortOrder: 2,
  },
  {
    ssid: 'PBRU - 5G',
    username: 'pbruhotel715',
    password: '20232566',
    sortOrder: 3,
  },
  {
    ssid: 'PBRU - 5G',
    username: 'pbruhotel201',
    password: '20232566',
    sortOrder: 4,
  },
  {
    ssid: 'PBRU - 5G',
    username: 'pbruhotel785',
    password: '20232566',
    sortOrder: 5,
  },
];

export const DEFAULT_WIFI_NETWORKS: WifiNetwork[] = DEFAULT_WIFI_SEED_ITEMS.map(
  (item, idx) => ({
    ...item,
    id: `default-${idx + 1}`,
  }),
);

export function groupWifiNetworks(networks: WifiNetwork[]): WifiGroup[] {
  const map = new Map<string, WifiGroup>();

  for (const item of networks) {
    const key = item.ssid.trim();
    if (!key) continue;
    const hasUsername = item.username.trim().length > 0;
    const existing = map.get(key);
    if (!existing) {
      map.set(key, {
        ssid: key,
        authType: hasUsername ? 'username-password' : 'password-only',
        accounts: [item],
        minSortOrder: item.sortOrder,
      });
    } else {
      existing.accounts.push(item);
      if (hasUsername) {
        existing.authType = 'username-password';
      }
      if (item.sortOrder < existing.minSortOrder) {
        existing.minSortOrder = item.sortOrder;
      }
    }
  }

  return Array.from(map.values())
    .map((group) => ({
      ...group,
      accounts: [...group.accounts].sort((a, b) => a.sortOrder - b.sortOrder),
    }))
    .sort((a, b) => a.minSortOrder - b.minSortOrder);
}

function escapeWifiField(value: string): string {
  return value.replace(/([\\;,:"])/g, '\\$1');
}

export function buildWifiQrPayload(ssid: string, password: string): string {
  if (!password) {
    return `WIFI:T:nopass;S:${escapeWifiField(ssid)};;`;
  }
  return `WIFI:T:WPA;S:${escapeWifiField(ssid)};P:${escapeWifiField(password)};;`;
}

export function validateWifiNetworkInput(input: WifiNetworkInput): ValidationResult {
  const ssid = input.ssid.trim();
  const username = input.username.trim();
  const password = input.password.trim();
  const sortOrder = Math.round(Number(input.sortOrder));

  if (ssid.length < WIFI_CONSTRAINTS.ssid.min) {
    return { valid: false, error: 'กรุณากรอกชื่อ Wi-Fi' };
  }
  if (ssid.length > WIFI_CONSTRAINTS.ssid.max) {
    return {
      valid: false,
      error: `ชื่อ Wi-Fi ต้องไม่เกิน ${WIFI_CONSTRAINTS.ssid.max} ตัวอักษร`,
    };
  }
  if (username.length > WIFI_CONSTRAINTS.username.max) {
    return {
      valid: false,
      error: `ชื่อผู้ใช้ต้องไม่เกิน ${WIFI_CONSTRAINTS.username.max} ตัวอักษร`,
    };
  }
  if (password.length > WIFI_CONSTRAINTS.password.max) {
    return {
      valid: false,
      error: `รหัสผ่านต้องไม่เกิน ${WIFI_CONSTRAINTS.password.max} ตัวอักษร`,
    };
  }
  if (
    !Number.isFinite(sortOrder) ||
    sortOrder < WIFI_CONSTRAINTS.sortOrder.min ||
    sortOrder > WIFI_CONSTRAINTS.sortOrder.max
  ) {
    return {
      valid: false,
      error: `ลำดับการแสดงผลต้องอยู่ระหว่าง ${WIFI_CONSTRAINTS.sortOrder.min} ถึง ${WIFI_CONSTRAINTS.sortOrder.max}`,
    };
  }

  return {
    valid: true,
    sanitized: {
      ssid,
      username,
      password,
      sortOrder,
    },
  };
}
