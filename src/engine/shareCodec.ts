export interface FamilySharePayload {
  noticeTitle: string;
  announcementDate: string;
  verifiedScore: number;
  overclaimGap: number;
  verdictTitle: string;
  checklist: string[];
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(encoded: string): string {
  const padded = encoded.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((encoded.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function encodeFamilyShare(payload: FamilySharePayload): string {
  return toBase64Url(JSON.stringify(payload));
}

export function decodeFamilyShare(token: string): FamilySharePayload | null {
  try {
    const raw = fromBase64Url(token);
    const parsed = JSON.parse(raw) as Partial<FamilySharePayload>;
    if (
      typeof parsed.announcementDate !== 'string' ||
      typeof parsed.verifiedScore !== 'number' ||
      !Array.isArray(parsed.checklist)
    ) {
      return null;
    }
    return {
      noticeTitle: typeof parsed.noticeTitle === 'string' ? parsed.noticeTitle : '청약 사전 점검',
      announcementDate: parsed.announcementDate,
      verifiedScore: parsed.verifiedScore,
      overclaimGap: typeof parsed.overclaimGap === 'number' ? parsed.overclaimGap : 0,
      verdictTitle: typeof parsed.verdictTitle === 'string' ? parsed.verdictTitle : '가족 교차 확인 요청',
      checklist: parsed.checklist.filter((item): item is string => typeof item === 'string'),
    };
  } catch {
    return null;
  }
}

export function buildFamilyShareUrl(payload: FamilySharePayload, origin?: string): string {
  const token = encodeFamilyShare(payload);
  const base =
    origin ?? (typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : 'https://cheongyak-check.vercel.app/');
  const cleanBase = base.split('?')[0];
  return `${cleanBase}?share=${token}`;
}
