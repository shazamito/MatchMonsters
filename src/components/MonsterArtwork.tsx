import React from 'react';
import { ElementType, GemCategory, MonsterDefinition } from '../core/rules/types';
import { getMonsterById } from '../content/monsters/catalog';

export const ELEMENT_THEME: Record<
  GemCategory,
  {
    name: string;
    shapeName: string;
    bgGradient: string;
    tileBg: string;
    tileBorder: string;
    tileShadow: string;
    borderColor: string;
    accentColor: string;
    textColor: string;
    colorblindSymbol: string;
  }
> = {
  fire: {
    name: 'Fogo',
    shapeName: 'Octógono Rubi',
    bgGradient: 'from-rose-600 to-orange-500',
    tileBg: 'bg-gradient-to-br from-red-500 via-red-600 to-orange-700',
    tileBorder: 'border-red-300/80',
    tileShadow: 'shadow-[inset_0_2px_4px_rgba(255,255,255,0.45),0_4px_0_#7F1D1D]',
    borderColor: 'border-rose-400',
    accentColor: '#EF4444',
    textColor: 'text-rose-400',
    colorblindSymbol: '🔥',
  },
  water: {
    name: 'Água',
    shapeName: 'Quadrado Chanfrado Azul',
    bgGradient: 'from-sky-500 to-blue-600',
    tileBg: 'bg-gradient-to-br from-sky-400 via-blue-500 to-blue-800',
    tileBorder: 'border-sky-200/80',
    tileShadow: 'shadow-[inset_0_2px_4px_rgba(255,255,255,0.45),0_4px_0_#1E3A8A]',
    borderColor: 'border-sky-300',
    accentColor: '#0EA5E9',
    textColor: 'text-sky-400',
    colorblindSymbol: '💧',
  },
  earth: {
    name: 'Terra',
    shapeName: 'Quadrado Chanfrado Verde',
    bgGradient: 'from-emerald-500 to-green-700',
    tileBg: 'bg-gradient-to-br from-emerald-400 via-emerald-600 to-green-800',
    tileBorder: 'border-emerald-200/80',
    tileShadow: 'shadow-[inset_0_2px_4px_rgba(255,255,255,0.45),0_4px_0_#064E3B]',
    borderColor: 'border-emerald-300',
    accentColor: '#10B981',
    textColor: 'text-emerald-400',
    colorblindSymbol: '🍃',
  },
  electric: {
    name: 'Elétrico',
    shapeName: 'Octógono Dourado',
    bgGradient: 'from-amber-400 to-yellow-500',
    tileBg: 'bg-gradient-to-br from-yellow-300 via-amber-400 to-amber-600',
    tileBorder: 'border-yellow-100/90',
    tileShadow: 'shadow-[inset_0_2px_4px_rgba(255,255,255,0.65),0_4px_0_#92400E]',
    borderColor: 'border-yellow-200',
    accentColor: '#EAB308',
    textColor: 'text-amber-300',
    colorblindSymbol: '⚡',
  },
  psychic: {
    name: 'Psíquico',
    shapeName: 'Losango Espiral',
    bgGradient: 'from-purple-600 to-fuchsia-600',
    tileBg: 'bg-gradient-to-br from-purple-500 via-purple-600 to-indigo-900',
    tileBorder: 'border-purple-200/80',
    tileShadow: 'shadow-[inset_0_2px_4px_rgba(255,255,255,0.45),0_4px_0_#3B0764]',
    borderColor: 'border-purple-300',
    accentColor: '#A855F7',
    textColor: 'text-purple-300',
    colorblindSymbol: '🌀',
  },
  berry: {
    name: 'Frutas',
    shapeName: 'Cacho de Framboesa',
    bgGradient: 'from-pink-500 to-rose-500',
    tileBg: 'bg-gradient-to-br from-pink-400 via-pink-500 to-rose-700',
    tileBorder: 'border-pink-200/85',
    tileShadow: 'shadow-[inset_0_2px_4px_rgba(255,255,255,0.5),0_4px_0_#831843]',
    borderColor: 'border-pink-300',
    accentColor: '#EC4899',
    textColor: 'text-pink-300',
    colorblindSymbol: '🍇',
  },
};

/**
 * Renderiza cada uma das 6 peças do jogo seguindo fielmente a lapidação 3D da imagem de referência:
 * - Água (Azul): Quadrado chanfrado 3D (corte esmeralda quadrado) com biséis ciano/azul-profundo e gota gravada
 * - Terra (Verde): Quadrado chanfrado 3D verde-lima/esmeralda com biséis iluminados no topo-esquerdo e folha gravada
 * - Fogo (Vermelho): Octógono 3D rubi lapidado em 8 facetas com brilho especular superior-esquerdo e chama central
 * - Elétrico (Amarelo): Octógono 3D dourado lapidado em 8 facetas com brilho solar intenso e raio central
 * - Psíquico (Roxo): Losango 3D (diamante rotacionado 45° com pontas chanfradas) e espiral branca central
 * - Frutas: Cacho 3D orgânico de framboesa/amora com 7 gomos brilhantes, cabo e folha verde no topo
 */
export function GemIconSvg({
  category,
  size = 30,
  fillContainer = false,
  colorblindMode = false,
}: {
  category: GemCategory;
  size?: number;
  fillContainer?: boolean;
  colorblindMode?: boolean;
}) {
  return (
    <div
      className={`relative flex items-center justify-center ${
        fillContainer ? 'w-full h-full' : ''
      }`}
      data-gem-shape={ELEMENT_THEME[category].shapeName}
    >
      <svg
        width={fillContainer ? '100%' : size}
        height={fillContainer ? '100%' : size}
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="overflow-visible drop-shadow-[0_3px_4px_rgba(0,0,0,0.55)]"
      >
        {category === 'water' && (
          <g>
            <defs>
              <linearGradient id="waterTableGrad" x1="15%" y1="15%" x2="85%" y2="85%">
                <stop offset="0%" stopColor="#67E8F9" />
                <stop offset="45%" stopColor="#38BDF8" />
                <stop offset="100%" stopColor="#0284C7" />
              </linearGradient>
              <linearGradient id="waterDropGrad" x1="20%" y1="15%" x2="80%" y2="90%">
                <stop offset="0%" stopColor="#7DD3FC" />
                <stop offset="100%" stopColor="#0369A1" />
              </linearGradient>
            </defs>
            {/* Base do quadrado chanfrado (8 vértices) */}
            <polygon
              points="18,4 82,4 96,18 96,82 82,96 18,96 4,82 4,18"
              fill="#0369A1"
              stroke="#082F49"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            {/* 8 Facetas de bisel 3D ao redor da mesa quadrada (21..79) */}
            {/* Topo (brilhante) */}
            <polygon points="18,4 82,4 78,21 22,21" fill="#A5F3FC" />
            {/* Canto Superior Esquerdo (brilho especular máximo) */}
            <polygon points="4,18 18,4 22,21 21,22" fill="#ECFEFF" />
            {/* Esquerda (iluminada) */}
            <polygon points="4,82 4,18 21,22 21,78" fill="#38BDF8" />
            {/* Canto Superior Direito */}
            <polygon points="82,4 96,18 79,22 78,21" fill="#38BDF8" />
            {/* Canto Inferior Esquerdo */}
            <polygon points="4,82 21,78 22,79 18,96" fill="#0284C7" />
            {/* Direita (sombra média) */}
            <polygon points="96,18 96,82 79,78 79,22" fill="#0284C7" />
            {/* Canto Inferior Direito (sombra profunda) */}
            <polygon points="79,78 96,82 82,96 78,79" fill="#1E3A8A" />
            {/* Base Inferior (sombra profunda) */}
            <polygon points="22,79 78,79 82,96 18,96" fill="#1D4ED8" />

            {/* Mesa central quadrada */}
            <rect
              x="21"
              y="21"
              width="58"
              height="58"
              rx="2"
              fill="url(#waterTableGrad)"
              stroke="#BAE6FD"
              strokeWidth="1.2"
            />
            {/* Gota de água gravada em relevo no centro */}
            <path
              d="M50 31C50 31 64 49 64 59C64 67 57.7 73 50 73C42.3 73 36 67 36 59C36 49 50 31 50 31Z"
              fill="url(#waterDropGrad)"
              stroke="#0284C7"
              strokeWidth="2"
            />
            <path
              d="M43 55C42 60 45 65 50 66"
              stroke="#E0F2FE"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </g>
        )}

        {category === 'earth' && (
          <g>
            <defs>
              <linearGradient id="earthTableGrad" x1="15%" y1="15%" x2="85%" y2="85%">
                <stop offset="0%" stopColor="#D9F99D" />
                <stop offset="45%" stopColor="#84CC16" />
                <stop offset="100%" stopColor="#16A34A" />
              </linearGradient>
              <linearGradient id="earthLeafGrad" x1="20%" y1="15%" x2="80%" y2="85%">
                <stop offset="0%" stopColor="#ECFCCB" />
                <stop offset="100%" stopColor="#65A30D" />
              </linearGradient>
            </defs>
            {/* Base do quadrado chanfrado verde */}
            <polygon
              points="18,4 82,4 96,18 96,82 82,96 18,96 4,82 4,18"
              fill="#15803D"
              stroke="#052E16"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            {/* 8 Facetas de bisel 3D */}
            {/* Topo (brilhante) */}
            <polygon points="18,4 82,4 78,21 22,21" fill="#ECFCCB" />
            {/* Canto Superior Esquerdo (brilho especular máximo) */}
            <polygon points="4,18 18,4 22,21 21,22" fill="#FFFFFF" />
            {/* Esquerda (iluminada) */}
            <polygon points="4,82 4,18 21,22 21,78" fill="#A3E635" />
            {/* Canto Superior Direito */}
            <polygon points="82,4 96,18 79,22 78,21" fill="#84CC16" />
            {/* Canto Inferior Esquerdo */}
            <polygon points="4,82 21,78 22,79 18,96" fill="#16A34A" />
            {/* Direita (sombra média) */}
            <polygon points="96,18 96,82 79,78 79,22" fill="#16A34A" />
            {/* Canto Inferior Direito (sombra profunda) */}
            <polygon points="79,78 96,82 82,96 78,79" fill="#14532D" />
            {/* Base Inferior (sombra profunda) */}
            <polygon points="22,79 78,79 82,96 18,96" fill="#15803D" />

            {/* Mesa central quadrada */}
            <rect
              x="21"
              y="21"
              width="58"
              height="58"
              rx="2"
              fill="url(#earthTableGrad)"
              stroke="#ECFCCB"
              strokeWidth="1.2"
            />
            {/* Folha gravada em relevo no centro */}
            <path
              d="M64 32C44 32 34 43 34 65C55 65 64 54 64 32Z"
              fill="url(#earthLeafGrad)"
              stroke="#15803D"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path
              d="M36 63C44 53 52 44 61 35"
              stroke="#365314"
              strokeWidth="2"
              strokeLinecap="round"
              strokeOpacity="0.55"
            />
          </g>
        )}

        {category === 'fire' && (
          <g>
            <defs>
              <linearGradient id="fireTableGrad" x1="20%" y1="10%" x2="80%" y2="90%">
                <stop offset="0%" stopColor="#FB7185" />
                <stop offset="45%" stopColor="#EF4444" />
                <stop offset="100%" stopColor="#B91C1C" />
              </linearGradient>
            </defs>
            {/* Base do Octógono 3D (8 lados simétricos) */}
            <polygon
              points="30,4 70,4 96,30 96,70 70,96 30,96 4,70 4,30"
              fill="#B91C1C"
              stroke="#450A0A"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            {/* 8 Facetas trapezoidais do octógono */}
            {/* Topo */}
            <polygon points="30,4 70,4 64,20 36,20" fill="#FECDD3" />
            {/* Noroeste (brilho especular intenso como na imagem) */}
            <polygon points="4,30 30,4 36,20 20,36" fill="#FFF1F2" />
            {/* Oeste */}
            <polygon points="4,70 4,30 20,36 20,64" fill="#F87171" />
            {/* Nordeste */}
            <polygon points="70,4 96,30 80,36 64,20" fill="#F43F5E" />
            {/* Sudoeste */}
            <polygon points="4,70 20,64 36,80 30,96" fill="#DC2626" />
            {/* Leste */}
            <polygon points="96,30 96,70 80,64 80,36" fill="#DC2626" />
            {/* Sudeste */}
            <polygon points="80,64 96,70 70,96 64,80" fill="#7F1D1D" />
            {/* Sul */}
            <polygon points="36,80 64,80 70,96 30,96" fill="#991B1B" />

            {/* Mesa octogonal central */}
            <polygon
              points="36,20 64,20 80,36 80,64 64,80 36,80 20,64 20,36"
              fill="url(#fireTableGrad)"
              stroke="#FECDD3"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            {/* Chama central clara em relevo como na imagem de referência */}
            <path
              d="M52 29C52 29 66 42 63 57C61 67 49 71 42 66C35 61 35 49 42 41C40 48 44 51 46 47C47 41 52 29 52 29Z"
              fill="#FFE4E6"
              stroke="#991B1B"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
          </g>
        )}

        {category === 'electric' && (
          <g>
            <defs>
              <linearGradient id="elecTableGrad" x1="15%" y1="10%" x2="85%" y2="90%">
                <stop offset="0%" stopColor="#FEF9C3" />
                <stop offset="50%" stopColor="#FDE047" />
                <stop offset="100%" stopColor="#EAB308" />
              </linearGradient>
            </defs>
            {/* Base do Octógono 3D Dourado */}
            <polygon
              points="30,4 70,4 96,30 96,70 70,96 30,96 4,70 4,30"
              fill="#CA8A04"
              stroke="#451A03"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            {/* 8 Facetas trapezoidais do octógono dourado */}
            {/* Topo */}
            <polygon points="30,4 70,4 64,20 36,20" fill="#FEF9C3" />
            {/* Noroeste (brilho branco-solar intenso) */}
            <polygon points="4,30 30,4 36,20 20,36" fill="#FFFFFF" />
            {/* Oeste */}
            <polygon points="4,70 4,30 20,36 20,64" fill="#FDE047" />
            {/* Nordeste */}
            <polygon points="70,4 96,30 80,36 64,20" fill="#FACC15" />
            {/* Sudoeste */}
            <polygon points="4,70 20,64 36,80 30,96" fill="#EAB308" />
            {/* Leste */}
            <polygon points="96,30 96,70 80,64 80,36" fill="#D97706" />
            {/* Sudeste */}
            <polygon points="80,64 96,70 70,96 64,80" fill="#92400E" />
            {/* Sul */}
            <polygon points="36,80 64,80 70,96 30,96" fill="#B45309" />

            {/* Mesa octogonal central */}
            <polygon
              points="36,20 64,20 80,36 80,64 64,80 36,80 20,64 20,36"
              fill="url(#elecTableGrad)"
              stroke="#FFFFFF"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            {/* Raio central claro gravado na mesa dourada */}
            <path
              d="M54 27L37 51H50L45 73L65 48H52L54 27Z"
              fill="#FEFCE8"
              stroke="#CA8A04"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
          </g>
        )}

        {category === 'psychic' && (
          <g>
            <defs>
              <linearGradient id="psyTableGrad" x1="20%" y1="15%" x2="80%" y2="85%">
                <stop offset="0%" stopColor="#F0ABFC" />
                <stop offset="45%" stopColor="#D946EF" />
                <stop offset="100%" stopColor="#9333EA" />
              </linearGradient>
            </defs>
            {/* Contorno externo: Losango 3D com pontas levemente chanfradas igual à referência */}
            <polygon
              points="45,4 55,4 96,45 96,55 55,96 45,96 4,55 4,45"
              fill="#7E22CE"
              stroke="#3B0764"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            {/* Facetas de bisel do losango */}
            {/* Faceta Noroeste (brilho especular intenso) */}
            <polygon points="4,45 45,4 50,18 18,50" fill="#FAE8FF" />
            {/* Faceta Nordeste */}
            <polygon points="55,4 96,45 82,50 50,18" fill="#E879F9" />
            {/* Faceta Sudoeste */}
            <polygon points="4,55 18,50 50,82 45,96" fill="#A855F7" />
            {/* Faceta Sudeste (sombra profunda) */}
            <polygon points="82,50 96,55 55,96 50,82" fill="#581C87" />

            {/* Mesa interna em losango */}
            <polygon
              points="50,18 82,50 50,82 18,50"
              fill="url(#psyTableGrad)"
              stroke="#F5D0FE"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            {/* Espiral branca (@) idêntica à gema roxa da imagem de referência */}
            <path
              d="M50 50C50 47.5 52.5 46 54.5 47.5C57 49.5 56.5 54 53.5 56C49.5 58.5 43.5 56.5 41.5 52C39 46.5 42 39.5 48 37.5C55.5 35 63.5 39.5 65.5 47C67.5 55.5 61.5 64.5 52.5 66C44 67.5 35.5 61.5 34.5 52.5"
              stroke="#FFFFFF"
              strokeWidth="3.6"
              strokeLinecap="round"
              fill="none"
            />
          </g>
        )}

        {category === 'berry' && (
          <g>
            <defs>
              <radialGradient id="drupeBright" cx="35%" cy="30%" r="68%">
                <stop offset="0%" stopColor="#FDA4AF" />
                <stop offset="38%" stopColor="#E11D48" />
                <stop offset="100%" stopColor="#881337" />
              </radialGradient>
              <radialGradient id="drupeDeep" cx="35%" cy="30%" r="68%">
                <stop offset="0%" stopColor="#FB7185" />
                <stop offset="42%" stopColor="#BE123C" />
                <stop offset="100%" stopColor="#4C0519" />
              </radialGradient>
              <linearGradient id="berryLeafGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#BEF264" />
                <stop offset="55%" stopColor="#65A30D" />
                <stop offset="100%" stopColor="#365314" />
              </linearGradient>
            </defs>

            {/* Cabo e cálice verde no topo-direito como na referência */}
            <path
              d="M54 27C62 21 71 14 78 13"
              stroke="#65A30D"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <path
              d="M54 28C59 27 65 30 68 36"
              stroke="#4D7C0F"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            {/* Folha verde alongada no topo apontando para a esquerda */}
            <path
              d="M64 18C48 7 24 8 14 15C26 24 46 25 64 18Z"
              fill="url(#berryLeafGrad)"
              stroke="#365314"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <path
              d="M18 15C33 15 48 16 61 18"
              stroke="#ECFCCB"
              strokeWidth="1.3"
              strokeLinecap="round"
              strokeOpacity="0.75"
            />

            {/* Cacho de 7 gomos (drupelets) de framboesa/amora inclinado */}
            {/* Gomo superior esquerdo */}
            <circle cx="38" cy="39" r="14.5" fill="url(#drupeBright)" />
            {/* Gomo superior direito */}
            <circle cx="56" cy="45" r="14.5" fill="url(#drupeDeep)" />
            {/* Gomo médio esquerdo */}
            <circle cx="29" cy="57" r="15" fill="url(#drupeBright)" />
            {/* Gomo médio direito */}
            <circle cx="64" cy="63" r="14.5" fill="url(#drupeDeep)" />
            {/* Gomo central */}
            <circle cx="46" cy="56" r="15.5" fill="url(#drupeBright)" />
            {/* Gomo inferior esquerdo */}
            <circle cx="25" cy="76" r="14.5" fill="url(#drupeBright)" />
            {/* Gomo inferior central-direito */}
            <circle cx="47" cy="76" r="15" fill="url(#drupeDeep)" />

            {/* Brilhos especulares rosados/brancos em cada gomo */}
            <circle cx="33" cy="34" r="3.2" fill="#FFE4E6" fillOpacity="0.85" />
            <circle cx="52" cy="40" r="2.8" fill="#FDA4AF" fillOpacity="0.8" />
            <circle cx="24" cy="52" r="3.4" fill="#FFE4E6" fillOpacity="0.85" />
            <circle cx="41" cy="51" r="3.8" fill="#FFFFFF" fillOpacity="0.9" />
            <circle cx="60" cy="58" r="2.8" fill="#FDA4AF" fillOpacity="0.75" />
            <circle cx="20" cy="71" r="3.2" fill="#FFE4E6" fillOpacity="0.85" />
            <circle cx="43" cy="71" r="3.2" fill="#FDA4AF" fillOpacity="0.85" />
          </g>
        )}
      </svg>

      {colorblindMode && (
        <span className="absolute -bottom-0.5 -right-0.5 text-[10px] font-black leading-none bg-slate-950/95 text-white px-1 py-0.5 rounded border border-white/50 shadow">
          {ELEMENT_THEME[category].colorblindSymbol}
        </span>
      )}
    </div>
  );
}

/**
 * Pedra / Joia de Ação (Action Jewel SVG) para representar visualmente cada jogada do turno (§7.2 e §7.3).
 * Suporta estados:
 * - 'filled': Jogada disponível (losango/cristal aceso brilhante)
 * - 'empty': Jogada já consumida neste turno (engaste escuro translúcido)
 * - 'glowing': Jogada extra recém-conquistada por combinação 4+ ou habilidade (cristal dourado/ciano pulsante)
 * - 'blocked': Jogada bloqueada por controle de grupo (Sono / Atordoamento) com cadeado
 * - 'temporary': Capacidade extra temporária concedida por habilidade/passiva
 */
export function ActionJewelSvg({
  state,
  size = 24,
  label,
}: {
  state: 'filled' | 'empty' | 'glowing' | 'blocked' | 'temporary';
  size?: number;
  label?: string;
}) {
  return (
    <div
      title={label}
      className={`relative inline-flex items-center justify-center transition-all duration-300 ${
        state === 'glowing'
          ? 'scale-110 drop-shadow-[0_0_8px_rgba(52,211,153,0.9)] animate-pulse'
          : state === 'filled'
          ? 'drop-shadow-[0_0_6px_rgba(56,189,248,0.65)]'
          : state === 'temporary'
          ? 'drop-shadow-[0_0_7px_rgba(250,204,21,0.8)]'
          : 'opacity-75'
      }`}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Moldura de engaste octogonal/diamante */}
        <polygon
          points="14,1.5 25,10 25,18 14,26.5 3,18 3,10"
          fill={
            state === 'empty'
              ? '#0F172A'
              : state === 'blocked'
              ? '#31102F'
              : state === 'glowing'
              ? '#059669'
              : state === 'temporary'
              ? '#D97706'
              : '#0284C7'
          }
          stroke={
            state === 'empty'
              ? '#475569'
              : state === 'blocked'
              ? '#F43F5E'
              : state === 'glowing'
              ? '#A7F3D0'
              : state === 'temporary'
              ? '#FEF08A'
              : '#E0F2FE'
          }
          strokeWidth="2"
          strokeLinejoin="round"
        />

        {/* Faceta interna da joia quando ativa */}
        {(state === 'filled' ||
          state === 'glowing' ||
          state === 'temporary') && (
          <g>
            <polygon
              points="14,4.5 21.5,10.5 14,15.5 6.5,10.5"
              fill={
                state === 'glowing'
                  ? '#6EE7B7'
                  : state === 'temporary'
                  ? '#FDE047'
                  : '#7DD3FC'
              }
            />
            <polygon
              points="14,15.5 21.5,10.5 21.5,17.5 14,23.5 6.5,17.5 6.5,10.5"
              fill={
                state === 'glowing'
                  ? '#10B981'
                  : state === 'temporary'
                  ? '#F59E0B'
                  : '#0EA5E9'
              }
              fillOpacity="0.85"
            />
            <circle cx="11.5" cy="9.5" r="1.6" fill="#FFFFFF" />
          </g>
        )}

        {/* Engaste vazio */}
        {state === 'empty' && (
          <polygon
            points="14,6 20,11 20,17 14,22 8,17 8,11"
            fill="#1E293B"
            stroke="#334155"
            strokeWidth="1.2"
          />
        )}

        {/* Ícone de cadeado/bloqueio por CC */}
        {state === 'blocked' && (
          <g>
            <rect
              x="9.5"
              y="13"
              width="9"
              height="7"
              rx="1.5"
              fill="#FB7185"
            />
            <path
              d="M11.5 13V10.5C11.5 9.1 12.6 8 14 8C15.4 8 16.5 9.1 16.5 10.5V13"
              stroke="#FFE4E6"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </g>
        )}
      </svg>
    </div>
  );
}

/**
 * Gera uma ilustração SVG vetorial original para qualquer um dos 60 monstros
 * baseada em sua espécie, silhueta, estágio evolutivo (1 fofo/compacto, 2 imponente/coroado) e skin.
 */
export function MonsterPortraitSvg({
  monsterId,
  skinId = 'default',
  size = 64,
  className = '',
}: {
  monsterId: string;
  skinId?: string;
  size?: number;
  className?: string;
}) {
  const def: MonsterDefinition | undefined = getMonsterById(monsterId);
  const skin =
    def?.skins.find((s) => s.id === skinId) || def?.skins[0] || {
      primaryHue: '#EF4444',
      accentHue: '#F59E0B',
    };

  const primary = skin.primaryHue;
  const accent = skin.accentHue;
  const isEvolved = (def?.stage ?? 1) >= 2;
  const sil = def?.silhouetteType || 'drake';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`select-none ${className}`}
      role="img"
      aria-label={def?.name || monsterId}
    >
      {/* Aura mágica para formas evoluídas */}
      {isEvolved && (
        <g>
          <circle
            cx="40"
            cy="42"
            r="34"
            fill={accent}
            fillOpacity="0.16"
            stroke={accent}
            strokeWidth="1.5"
            strokeDasharray="4 3"
          />
          <polygon
            points="40,4 45,14 54,10 49,20 31,20 26,10 35,14"
            fill={accent}
            stroke="#0F172A"
            strokeWidth="1.5"
          />
        </g>
      )}

      {/* Asas ou Cristais Traseiros para estágios evoluídos */}
      {isEvolved && (sil === 'drake' || sil === 'avian' || sil === 'phantom') && (
        <g>
          <path
            d="M18 44L4 22L22 28L12 14L28 28Z"
            fill={accent}
            stroke="#0F172A"
            strokeWidth="2"
          />
          <path
            d="M62 44L76 22L58 28L68 14L52 28Z"
            fill={accent}
            stroke="#0F172A"
            strokeWidth="2"
          />
        </g>
      )}

      {/* Orelhas / Chifres conforme silhueta */}
      {sil === 'rabbit' && (
        <g>
          <ellipse
            cx="28"
            cy="19"
            rx="6"
            ry="15"
            transform="rotate(-12 28 19)"
            fill={primary}
            stroke="#0F172A"
            strokeWidth="2.5"
          />
          <ellipse
            cx="52"
            cy="19"
            rx="6"
            ry="15"
            transform="rotate(12 52 19)"
            fill={primary}
            stroke="#0F172A"
            strokeWidth="2.5"
          />
          <ellipse
            cx="28"
            cy="20"
            rx="3"
            ry="10"
            transform="rotate(-12 28 20)"
            fill={accent}
          />
          <ellipse
            cx="52"
            cy="20"
            rx="3"
            ry="10"
            transform="rotate(12 52 20)"
            fill={accent}
          />
        </g>
      )}

      {(sil === 'drake' || sil === 'beast') && (
        <g>
          <polygon
            points="20,30 14,12 31,22"
            fill={accent}
            stroke="#0F172A"
            strokeWidth="2.5"
          />
          <polygon
            points="60,30 66,12 49,22"
            fill={accent}
            stroke="#0F172A"
            strokeWidth="2.5"
          />
        </g>
      )}

      {sil === 'fungi' && (
        <path
          d="M12 36C12 18 68 18 68 36Z"
          fill={accent}
          stroke="#0F172A"
          strokeWidth="2.5"
        />
      )}

      {/* Tentáculos para Kraken */}
      {sil === 'kraken' && (
        <g>
          <path
            d="M18 56C10 62 12 72 22 68"
            stroke={primary}
            strokeWidth="6"
            strokeLinecap="round"
          />
          <path
            d="M62 56C70 62 68 72 58 68"
            stroke={primary}
            strokeWidth="6"
            strokeLinecap="round"
          />
          <path
            d="M32 62C30 73 36 75 38 67"
            stroke={accent}
            strokeWidth="5"
            strokeLinecap="round"
          />
          <path
            d="M48 62C50 73 44 75 42 67"
            stroke={accent}
            strokeWidth="5"
            strokeLinecap="round"
          />
        </g>
      )}

      {/* Corpo Principal */}
      {sil === 'golem' || sil === 'shell' ? (
        <polygon
          points="40,16 64,28 60,62 40,70 20,62 16,28"
          fill={primary}
          stroke="#0F172A"
          strokeWidth="3"
        />
      ) : sil === 'serpent' ? (
        <path
          d="M24 64C16 50 22 20 40 20C58 20 62 46 52 64Z"
          fill={primary}
          stroke="#0F172A"
          strokeWidth="3"
        />
      ) : (
        <circle
          cx="40"
          cy="45"
          r={isEvolved ? 24 : 21}
          fill={primary}
          stroke="#0F172A"
          strokeWidth="3"
        />
      )}

      {/* Barriga / Detalhe Peitoral */}
      <ellipse
        cx="40"
        cy="51"
        rx={isEvolved ? 14 : 11}
        ry={isEvolved ? 11 : 9}
        fill={accent}
        fillOpacity="0.85"
      />

      {/* Olhos Expressivos */}
      {isEvolved ? (
        // Olhos ferozes / determinados na evolução
        <g>
          <polygon points="24,36 36,40 26,44" fill="#0F172A" />
          <polygon points="56,36 44,40 54,44" fill="#0F172A" />
          <circle cx="30" cy="40" r="2.5" fill="#FFFFFF" />
          <circle cx="50" cy="40" r="2.5" fill="#FFFFFF" />
        </g>
      ) : (
        // Olhos grandes e carismáticos na forma inicial
        <g>
          <circle cx="30" cy="41" r="5.5" fill="#0F172A" />
          <circle cx="50" cy="41" r="5.5" fill="#0F172A" />
          <circle cx="28.5" cy="39" r="2.2" fill="#FFFFFF" />
          <circle cx="48.5" cy="39" r="2.2" fill="#FFFFFF" />
        </g>
      )}

      {/* Boca / Sorriso / Presas */}
      {isEvolved ? (
        <g>
          <path
            d="M32 50Q40 55 48 50"
            stroke="#0F172A"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <polygon points="34,51 36,55 38,51" fill="#FFFFFF" />
          <polygon points="42,51 44,55 46,51" fill="#FFFFFF" />
        </g>
      ) : (
        <path
          d="M35 48Q40 52 45 48"
          stroke="#0F172A"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      )}

      {/* Emblema Elemental na Testa */}
      <circle
        cx="40"
        cy="29"
        r="4"
        fill={accent}
        stroke="#0F172A"
        strokeWidth="1.5"
      />
    </svg>
  );
}
