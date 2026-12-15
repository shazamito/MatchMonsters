/*
 * ConviteSala — padrão TTApps de convite para a sala (v1).
 *
 * FONTE ÚNICA: shazamito/TTApps, padroes/convite-sala/ConviteSala.tsx
 * Cada jogo guarda uma CÓPIA idêntica deste arquivo. Não edite a cópia:
 * mude aqui e rode `padroes/convite-sala/sincronizar.sh` (veja o README).
 *
 * Dependências: react e react-dom (18 ou 19) e qrcode (`npm i qrcode @types/qrcode`).
 * O estilo vem embutido (classes `tt-convite*`); a cor de destaque segue a
 * variável CSS `--tt-convite-acento` do jogo, se houver.
 */
import QRCode from 'qrcode'
import { useCallback, useEffect, useId, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

export const CONVITE_SALA_VERSAO = 1

export interface ConviteSalaProps {
  /** Link público para entrar na sala (nunca inclua token de sessão). */
  url: string
  /** Código da sala, mostrado grande. */
  codigo?: string
  /** Nome do jogo, usado na mensagem de convite e no nome do PNG do QR. */
  jogo: string
  /** Mensagem antes do link. Padrão: "Bora jogar <jogo>? Entre na minha sala <codigo>:" */
  mensagem?: string
  /** Versão menor, para menus e painéis laterais. */
  compacto?: boolean
  /** Texto de ajuda abaixo do código. */
  dica?: string
  className?: string
}

type Status = { tipo: 'ok' | 'erro'; texto: string } | null

export function ConviteSala({ url, codigo, jogo, mensagem, compacto, dica, className }: ConviteSalaProps) {
  useEstilo()
  const [qr, setQr] = useState<string | null>(null)
  const [status, setStatus] = useState<Status>(null)
  const [ampliado, setAmpliado] = useState(false)
  const [podeNativo, setPodeNativo] = useState(false)
  const idStatus = useId()

  const texto = mensagem ?? `Bora jogar ${jogo}? Entre na minha sala${codigo ? ` ${codigo}` : ''}:`
  const textoCompleto = `${texto} ${url}`

  useEffect(() => {
    let vivo = true
    QRCode.toDataURL(url, { margin: 2, width: 512, errorCorrectionLevel: 'M', color: { dark: '#000000', light: '#ffffff' } })
      .then((d) => vivo && setQr(d))
      .catch(() => vivo && setQr(null))
    return () => {
      vivo = false
    }
  }, [url])

  useEffect(() => {
    setPodeNativo(typeof navigator !== 'undefined' && typeof navigator.share === 'function')
  }, [])

  useEffect(() => {
    if (!status) return
    const t = setTimeout(() => setStatus(null), 2500)
    return () => clearTimeout(t)
  }, [status])

  useEffect(() => {
    if (!ampliado) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setAmpliado(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [ampliado])

  const copiar = useCallback(async (valor: string, rotulo: string) => {
    const ok = await copiarTexto(valor)
    setStatus(ok ? { tipo: 'ok', texto: `${rotulo} copiado!` } : { tipo: 'erro', texto: 'Não deu para copiar. Selecione o link abaixo.' })
  }, [])

  const compartilhar = useCallback(async () => {
    try {
      await navigator.share({ title: jogo, text: texto, url })
    } catch (e) {
      if ((e as { name?: string })?.name === 'AbortError') return
      await copiar(url, 'Link')
    }
  }, [jogo, texto, url, copiar])

  const baixarQr = useCallback(() => {
    if (!qr) return
    const a = document.createElement('a')
    a.href = qr
    a.download = `convite-${slug(jogo)}${codigo ? `-${codigo}` : ''}.png`
    document.body.appendChild(a)
    a.click()
    a.remove()
  }, [qr, jogo, codigo])

  const t = encodeURIComponent(textoCompleto)
  const canais: Array<{ id: string; nome: string; href: string; icone: ReactNode }> = [
    { id: 'whatsapp', nome: 'WhatsApp', href: `https://wa.me/?text=${t}`, icone: <IconeWhatsapp /> },
    { id: 'telegram', nome: 'Telegram', href: `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(texto)}`, icone: <IconeTelegram /> },
    { id: 'email', nome: 'E-mail', href: `mailto:?subject=${encodeURIComponent(`Convite: ${jogo}`)}&body=${t}`, icone: <IconeEmail /> },
    { id: 'sms', nome: 'SMS', href: `sms:?&body=${t}`, icone: <IconeSms /> },
  ]

  return (
    <div className={`tt-convite${compacto ? ' tt-convite--compacto' : ''}${className ? ` ${className}` : ''}`} data-testid="convite">
      <div className="tt-convite__topo">
        <button type="button" className="tt-convite__qr" onClick={() => qr && setAmpliado(true)} aria-label="Ampliar QR Code" title="Ampliar QR Code" disabled={!qr}>
          {qr ? <img src={qr} alt={`QR Code para entrar na sala${codigo ? ` ${codigo}` : ''}`} width={compacto ? 112 : 168} height={compacto ? 112 : 168} /> : <span className="tt-convite__qr-espera">gerando QR…</span>}
        </button>
        <div className="tt-convite__info">
          {codigo && (
            <>
              <span className="tt-convite__rotulo">Código da sala</span>
              <button type="button" className="tt-convite__codigo" data-testid="convite-codigo" onClick={() => copiar(codigo, 'Código')} title="Copiar código" aria-label={`Código da sala ${codigo.split('').join(' ')}. Toque para copiar.`}>
                {codigo}
              </button>
            </>
          )}
          <p className="tt-convite__dica">{dica ?? 'Aponte a câmera para o QR, ou envie o link.'}</p>
          <span className="tt-convite__url" aria-describedby={idStatus}>
            {url.replace(/^https?:\/\//, '')}
          </span>
        </div>
      </div>

      <div className="tt-convite__acoes">
        <button type="button" className="tt-convite__btn tt-convite__btn--primario" data-testid="convite-copiar" onClick={() => copiar(url, 'Link')}>
          <IconeLink /> Copiar link
        </button>
        {podeNativo && (
          <button type="button" className="tt-convite__btn tt-convite__btn--primario" data-testid="convite-compartilhar" onClick={compartilhar}>
            <IconeCompartilhar /> Compartilhar
          </button>
        )}
      </div>

      <div className="tt-convite__canais" role="group" aria-label="Enviar convite por">
        {canais.map((c) => (
          <a key={c.id} className={`tt-convite__canal tt-convite__canal--${c.id}`} href={c.href} target="_blank" rel="noopener noreferrer" data-testid={`convite-${c.id}`}>
            {c.icone}
            <span>{c.nome}</span>
          </a>
        ))}
        <button type="button" className="tt-convite__canal tt-convite__canal--qr" onClick={baixarQr} disabled={!qr} data-testid="convite-baixar-qr">
          <IconeBaixar />
          <span>Baixar QR</span>
        </button>
      </div>

      <p id={idStatus} className={`tt-convite__status${status ? ` tt-convite__status--${status.tipo}` : ''}`} role="status" aria-live="polite">
        {status?.texto ?? ''}
      </p>

      {ampliado &&
        qr &&
        createPortal(
        <div className="tt-convite__tela" role="dialog" aria-modal="true" aria-label="QR Code ampliado" onClick={() => setAmpliado(false)}>
          <img src={qr} alt={`QR Code para entrar na sala${codigo ? ` ${codigo}` : ''}`} />
          {codigo && <strong>{codigo}</strong>}
          <span>{url.replace(/^https?:\/\//, '')}</span>
          <button type="button" className="tt-convite__btn" onClick={() => setAmpliado(false)}>
            Fechar
          </button>
        </div>,
          document.body,
        )}
    </div>
  )
}

async function copiarTexto(valor: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(valor)
      return true
    }
  } catch {
    /* cai no plano B */
  }
  try {
    const ta = document.createElement('textarea')
    ta.value = valor
    ta.setAttribute('readonly', '')
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    ta.remove()
    return ok
  } catch {
    return false
  }
}

function slug(s: string) {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

const ICONE = { width: 18, height: 18, viewBox: '0 0 24 24', 'aria-hidden': true, focusable: false } as const

function IconeLink() {
  return (
    <svg {...ICONE} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 13a5 5 0 0 0 7.07 0l3-3a5 5 0 0 0-7.07-7.07l-1.5 1.5" />
      <path d="M14 11a5 5 0 0 0-7.07 0l-3 3a5 5 0 0 0 7.07 7.07l1.5-1.5" />
    </svg>
  )
}
function IconeCompartilhar() {
  return (
    <svg {...ICONE} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <circle cx="18" cy="5" r="3" />
      <circle cx="6" cy="12" r="3" />
      <circle cx="18" cy="19" r="3" />
      <path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" />
    </svg>
  )
}
function IconeWhatsapp() {
  return (
    <svg {...ICONE} fill="currentColor">
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.2 2.2 2.2 0 0 0 .1-1.3c0-.1-.2-.2-.5-.3Z" />
    </svg>
  )
}
function IconeTelegram() {
  return (
    <svg {...ICONE} fill="currentColor">
      <path d="M21.9 4.3 18.7 19.4c-.2 1-.9 1.3-1.8.8l-4.8-3.6-2.3 2.2c-.3.3-.5.5-1 .5l.3-4.9 8.9-8c.4-.3-.1-.5-.6-.2L6.4 13.1l-4.7-1.5c-1-.3-1-1 .2-1.5L20.5 3c.9-.3 1.6.2 1.4 1.3Z" />
    </svg>
  )
}
function IconeEmail() {
  return (
    <svg {...ICONE} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m3 7 9 6 9-6" />
    </svg>
  )
}
function IconeSms() {
  return (
    <svg {...ICONE} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.4A8 8 0 1 1 21 12Z" />
      <path d="M8 12h.01M12 12h.01M16 12h.01" />
    </svg>
  )
}
function IconeBaixar() {
  return (
    <svg {...ICONE} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
    </svg>
  )
}

const ID_ESTILO = 'tt-convite-estilo-v1'

function useEstilo() {
  useEffect(() => {
    if (document.getElementById(ID_ESTILO)) return
    const el = document.createElement('style')
    el.id = ID_ESTILO
    el.textContent = CSS
    document.head.appendChild(el)
  }, [])
}

const CSS = `
.tt-convite{--tt-ac:var(--tt-convite-acento,#2563eb);--tt-ac-txt:var(--tt-convite-acento-texto,#fff);display:flex;flex-direction:column;gap:12px;width:100%;max-width:520px;color:inherit;text-align:left}
.tt-convite *{box-sizing:border-box}
.tt-convite__topo{display:flex;gap:14px;align-items:center}
.tt-convite__qr{flex:none;padding:6px;border:0;border-radius:12px;background:#fff;cursor:zoom-in;line-height:0;box-shadow:0 1px 4px rgba(0,0,0,.18)}
.tt-convite__qr img{display:block;width:168px;height:168px;image-rendering:pixelated}
.tt-convite__qr-espera{display:grid;place-items:center;width:168px;height:168px;color:#555;font-size:13px;line-height:1.2}
.tt-convite__info{display:flex;flex-direction:column;gap:4px;min-width:0}
.tt-convite__rotulo{font-size:12px;letter-spacing:.06em;text-transform:uppercase;opacity:.7}
.tt-convite__codigo{align-self:flex-start;padding:0;border:0;background:none;color:inherit;font:700 34px/1.05 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.12em;cursor:copy}
.tt-convite__dica{margin:2px 0 0;font-size:14px;opacity:.8}
.tt-convite__url{font-size:12px;opacity:.65;word-break:break-all;user-select:all}
.tt-convite__acoes{display:flex;gap:8px;flex-wrap:wrap}
.tt-convite__btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:10px 16px;border:1px solid color-mix(in srgb,currentColor 25%,transparent);border-radius:10px;background:color-mix(in srgb,currentColor 8%,transparent);color:inherit;font-family:inherit;font-weight:600;font-size:15px;line-height:1.1;cursor:pointer}
.tt-convite__btn--primario{flex:1 1 140px;border-color:transparent;background:var(--tt-ac);color:var(--tt-ac-txt)}
.tt-convite__btn:hover,.tt-convite__canal:hover{filter:brightness(1.08)}
.tt-convite__btn:focus-visible,.tt-convite__canal:focus-visible,.tt-convite__qr:focus-visible,.tt-convite__codigo:focus-visible{outline:3px solid var(--tt-ac);outline-offset:2px}
.tt-convite__canais{display:grid;grid-template-columns:repeat(5,1fr);gap:6px}
.tt-convite__canal{display:flex;flex-direction:column;align-items:center;gap:4px;min-height:56px;padding:8px 4px;border:1px solid color-mix(in srgb,currentColor 18%,transparent);border-radius:10px;background:color-mix(in srgb,currentColor 5%,transparent);color:inherit;font-family:inherit;font-weight:500;font-size:12px;line-height:1.1;text-decoration:none;cursor:pointer}
.tt-convite__canal svg{width:22px;height:22px}
.tt-convite__canal--whatsapp svg{color:#25d366}
.tt-convite__canal--telegram svg{color:#29a9eb}
.tt-convite__canal:disabled,.tt-convite__qr:disabled{opacity:.5;cursor:default}
.tt-convite__status{min-height:1.2em;margin:0;font-size:13px;font-weight:600}
.tt-convite__status--ok{color:#16a34a}
.tt-convite__status--erro{color:#dc2626}
.tt-convite--compacto{gap:8px}
.tt-convite--compacto .tt-convite__qr img,.tt-convite--compacto .tt-convite__qr-espera{width:112px;height:112px}
.tt-convite--compacto .tt-convite__codigo{font-size:26px}
.tt-convite--compacto .tt-convite__dica{display:none}
.tt-convite--compacto .tt-convite__btn{min-height:40px;padding:8px 12px;font-size:14px}
.tt-convite--compacto .tt-convite__canal{min-height:48px;padding:6px 2px;font-size:11px}
.tt-convite__tela{position:fixed;inset:0;z-index:2147483000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:24px;background:#fff;color:#111;cursor:zoom-out}
.tt-convite__tela img{width:min(82vw,70vh);height:auto;image-rendering:pixelated}
.tt-convite__tela strong{font:700 clamp(32px,8vw,64px)/1 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.14em}
.tt-convite__tela span{font-size:16px;color:#444;word-break:break-all;text-align:center}
@media (max-width:380px){.tt-convite__topo{flex-direction:column;align-items:flex-start}.tt-convite__canais{grid-template-columns:repeat(3,1fr)}}
`
