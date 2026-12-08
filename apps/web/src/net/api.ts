import type { RoomConfig } from '@mm/protocol';
import { BASE_URL } from '../router.ts';

const API_BASE = `${BASE_URL}/api`;

export interface RoomSummary {
  code: string;
  phase: string;
  mode: RoomConfig['mode'];
  seatsTotal: number;
  seatsTaken: number;
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, { credentials: 'same-origin', ...init, headers: { 'content-type': 'application/json', ...(init?.headers ?? {}) } });
  if (!res.ok) {
    let code = `http_${res.status}`;
    try {
      code = ((await res.json()) as { error?: string }).error ?? code;
    } catch {
      /* sem corpo */
    }
    throw new Error(code);
  }
  return (await res.json()) as T;
}

export const ensureSession = () => call<{ publicId: string }>(`${API_BASE}/session`, { method: 'POST', body: '{}' });
export const createRoom = (config: RoomConfig) => call<{ code: string }>(`${API_BASE}/rooms`, { method: 'POST', body: JSON.stringify({ config }) });
export const roomInfo = (code: string) => call<RoomSummary>(`${API_BASE}/rooms/${encodeURIComponent(code)}`);

export const API_ERROR_TEXT: Record<string, string> = {
  not_found: 'Sala não encontrada ou encerrada.',
  rate_limited: 'Muitas salas criadas em pouco tempo. Aguarde um minuto.',
  no_session: 'Sessão expirada. Recarregue a página.',
  forbidden_origin: 'Origem não autorizada.',
  server_misconfigured: 'Servidor sem configuração de sessão.',
};
