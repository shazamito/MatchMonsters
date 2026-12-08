import { describe, expect, it } from 'vitest';
import { isOriginAllowed, isSpaFallbackPath, normalizeApiRoute } from '../src/http.ts';
import { issueSession, resolveSecret, sessionCookie, verifySession } from '../src/session.ts';

describe('roteamento, origens e cookies (/match-monsters/)', () => {
  it('normaliza rotas de API/WS sob /match-monsters/ e mantém compatibilidade interna', () => {
    expect(normalizeApiRoute('/match-monsters/api/health')).toBe('/api/health');
    expect(normalizeApiRoute('/match-monsters/api/session')).toBe('/api/session');
    expect(normalizeApiRoute('/match-monsters/api/rooms/K7M2QX')).toBe('/api/rooms/K7M2QX');
    expect(normalizeApiRoute('/match-monsters/ws/K7M2QX')).toBe('/ws/K7M2QX');
    expect(normalizeApiRoute('/api/health')).toBe('/api/health');
    expect(normalizeApiRoute('/ws/K7M2QX')).toBe('/ws/K7M2QX');
    expect(normalizeApiRoute('/match-monsters/')).toBeNull();
    expect(normalizeApiRoute('/match-monsters/sala/K7M2QX')).toBeNull();
    expect(normalizeApiRoute('/match-monsters/assets/index.js')).toBeNull();
  });

  it('distingue deep-links SPA de arquivos estáticos ausentes', () => {
    expect(isSpaFallbackPath('/match-monsters/sala/K7M2QX')).toBe(true);
    expect(isSpaFallbackPath('/match-monsters/monstropedia')).toBe(true);
    expect(isSpaFallbackPath('/match-monsters/regras')).toBe(true);
    expect(isSpaFallbackPath('/match-monsters/assets/missing.js')).toBe(false);
    expect(isSpaFallbackPath('/match-monsters/favicon.ico')).toBe(false);
    expect(isSpaFallbackPath('/outro-app/sala/K7M2QX')).toBe(false);
  });

  it('valida Origin: aceita self, ALLOWED_ORIGINS e previews estritos *.ttapps.pages.dev', () => {
    const self = 'https://match-monsters.campus-alt.workers.dev';
    const allowed = 'https://ttapps.pages.dev,https://match-monsters.campus-alt.workers.dev';
    expect(isOriginAllowed(self, self, allowed)).toBe(true);
    expect(isOriginAllowed('https://ttapps.pages.dev', self, allowed)).toBe(true);
    expect(isOriginAllowed('https://preview-abc123.ttapps.pages.dev', self, allowed)).toBe(true);
    expect(isOriginAllowed('https://9f2a1b.ttapps.pages.dev', self, '')).toBe(true);
    // Rejeições de segurança
    expect(isOriginAllowed(null, self, allowed)).toBe(false);
    expect(isOriginAllowed('http://preview-abc123.ttapps.pages.dev', self, allowed)).toBe(false);
    expect(isOriginAllowed('https://a.b.ttapps.pages.dev', self, allowed)).toBe(false);
    expect(isOriginAllowed('https://ttapps.pages.dev.evil.com', self, allowed)).toBe(false);
    expect(isOriginAllowed('https://evil.example', self, allowed)).toBe(false);
  });

  it('emite cookie escopado em Path=/match-monsters, HttpOnly, SameSite=Lax e Secure em HTTPS', async () => {
    const secret = resolveSecret({ ENVIRONMENT: 'development' })!;
    const { token, session } = await issueSession(secret, 1_700_000_000_000);
    const prod = sessionCookie(token, true);
    const local = sessionCookie(token, false);
    expect(prod).toContain('Path=/match-monsters');
    expect(prod).toContain('HttpOnly');
    expect(prod).toContain('SameSite=Lax');
    expect(prod).toContain('; Secure');
    expect(local).not.toContain('Secure');
    expect(await verifySession(secret, token, 1_700_000_000_000)).toEqual(session);
    expect(resolveSecret({ ENVIRONMENT: 'production' })).toBeNull();
  });
});
