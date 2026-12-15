import React, { useState } from 'react';
import {
  BAG_ITEM_DEFS,
  type BagItemId,
  getSetPieceIconPath,
  parseGearPieceItemId,
  type SetPieceKey,
} from '../../game/inventory';
import type { ArmorSetTier } from '../../game/progression';
import type { CharacterClass } from '../../game/mapData';
import {
  getBowIconSpec,
  getElfArmorIconSpec,
  getElfPieceIconSpec,
  ProcessedIcon,
  type SpriteIconSpec,
} from '../../utils/iconProcessor';
import {
  DIVINE_ELIXIR_ICON_URL,
  getAssetFileName,
  reportAssetFailure,
  resolveAssetUrl,
  TRANSFORM_SCROLL_ICON_URL,
} from '../../config/assetManifest';

interface BagItemIconProps {
  itemId: BagItemId;
  equippedSet?: ArmorSetTier;
  characterClass?: CharacterClass;
  className?: string;
}

const EQUIP_ICON_PIECE: Partial<Record<BagItemId, SetPieceKey>> = {
  knight_helm: 'helm',
  silver_plate_armor: 'armor',
  knight_gauntlets: 'arms',
  knight_greaves: 'boots',
  lion_ring: 'ring',
  aether_pendant: 'neck',
  knight_sword_set: 'sword',
  celestial_bow: 'bow',
  mystic_orb: 'orb',
};

const ORB_TIER_PALETTE: Record<ArmorSetTier, { core: string; mid: string; outer: string; rune: string }> = {
  lv1: { core: '#f3e8ff', mid: '#a855f7', outer: '#3b0764', rune: '#d8b4fe' },
  lv10: { core: '#e0f2fe', mid: '#8b5cf6', outer: '#312e81', rune: '#a5b4fc' },
  lv20: { core: '#fae8ff', mid: '#c026d3', outer: '#4a044e', rune: '#f0abfc' },
  lv30: { core: '#ede9fe', mid: '#9333ea', outer: '#2e1065', rune: '#fde047' },
  lv40: { core: '#fef3c7', mid: '#a855f7', outer: '#1e1b4b', rune: '#fbbf24' },
  lv50: { core: '#fffbeb', mid: '#d946ef', outer: '#14072b', rune: '#fde047' },
};

const MysticOrbSvg: React.FC<{ tier: ArmorSetTier; className: string }> = ({ tier, className }) => {
  const palette = ORB_TIER_PALETTE[tier] ?? ORB_TIER_PALETTE.lv1;
  const gradId = `orbGrad_${tier}`;
  return (
    <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
      <defs>
        <radialGradient id={gradId} cx="42%" cy="38%" r="55%">
          <stop offset="0%" stopColor={palette.core} />
          <stop offset="52%" stopColor={palette.mid} />
          <stop offset="100%" stopColor={palette.outer} />
        </radialGradient>
      </defs>
      <circle cx="24" cy="24" r="20" stroke={palette.rune} strokeWidth="1.2" strokeDasharray="3 2.5" opacity="0.7" />
      <ellipse cx="24" cy="24" rx="19" ry="7.5" transform="rotate(-24 24 24)" stroke={palette.rune} strokeWidth="1.4" opacity="0.85" />
      <circle cx="24" cy="24" r="12.5" fill={`url(#${gradId})`} stroke={palette.rune} strokeWidth="1.6" />
      <path d="M24 14L26.2 21.8L34 24L26.2 26.2L24 34L21.8 26.2L14 24L21.8 21.8L24 14Z" fill="#ffffff" opacity="0.85" />
    </svg>
  );
};

const RemoteBagIcon: React.FC<{
  logicalPath: string;
  alt?: string;
  className: string;
  fallback?: React.ReactNode;
}> = ({ logicalPath, alt = '', className, fallback }) => {
  const [failed, setFailed] = useState(false);
  const resolved = resolveAssetUrl(logicalPath);

  if (failed && fallback) {
    return <>{fallback}</>;
  }

  return (
    <img
      src={resolved}
      alt={alt}
      referrerPolicy="no-referrer"
      draggable={false}
      onError={() => {
        reportAssetFailure({
          logicalPath,
          fileName: getAssetFileName(logicalPath),
          url: resolved,
          category: 'image',
          reason: `โหลดไอคอนไอเทม ${getAssetFileName(logicalPath)} ไม่สำเร็จ`,
        });
        setFailed(true);
      }}
      className={`${className} select-none object-contain`}
    />
  );
};

export const BagItemIcon: React.FC<BagItemIconProps> = React.memo(
  ({ itemId, equippedSet = 'lv1', characterClass = 'knight', className = 'h-full w-full' }) => {
    const parsedPiece = parseGearPieceItemId(itemId);
    if (parsedPiece) {
      if (parsedPiece.piece === 'orb') {
        return <MysticOrbSvg tier={parsedPiece.tier} className={className} />;
      }
      if (parsedPiece.piece === 'bow') {
        return (
          <ProcessedIcon
            spec={getBowIconSpec(parsedPiece.tier)}
            alt={BAG_ITEM_DEFS[itemId]?.nameTh ?? 'ธนูเอลฟ์'}
            className={className}
            fallback={
              <RemoteBagIcon
                logicalPath={getSetPieceIconPath(parsedPiece.tier, parsedPiece.piece)}
                className={className}
              />
            }
          />
        );
      }
      if (
        characterClass === 'elf' &&
        (parsedPiece.piece === 'helm' ||
          parsedPiece.piece === 'armor' ||
          parsedPiece.piece === 'arms' ||
          parsedPiece.piece === 'boots')
      ) {
        return (
          <ProcessedIcon
            spec={getElfPieceIconSpec(parsedPiece.piece, parsedPiece.tier)}
            alt={BAG_ITEM_DEFS[itemId]?.nameTh ?? 'อุปกรณ์เอลฟ์'}
            className={className}
            fallback={
              <RemoteBagIcon
                logicalPath={getSetPieceIconPath(parsedPiece.tier, parsedPiece.piece)}
                className={className}
              />
            }
          />
        );
      }
      return (
        <RemoteBagIcon
          logicalPath={getSetPieceIconPath(parsedPiece.tier, parsedPiece.piece)}
          alt={BAG_ITEM_DEFS[itemId]?.nameTh ?? ''}
          className={className}
        />
      );
    }

    const fullSetTier = itemId.startsWith('set_') ? BAG_ITEM_DEFS[itemId]?.setTier : undefined;
    if (fullSetTier) {
      if (characterClass === 'elf') {
        return (
          <ProcessedIcon
            spec={getElfArmorIconSpec(fullSetTier)}
            alt={BAG_ITEM_DEFS[itemId]?.nameTh ?? 'ชุดเกราะเอลฟ์'}
            className={className}
            fallback={
              <RemoteBagIcon
                logicalPath={getSetPieceIconPath(fullSetTier, 'armor')}
                className={className}
              />
            }
          />
        );
      }
      return (
        <RemoteBagIcon
          logicalPath={getSetPieceIconPath(fullSetTier, 'armor')}
          alt={BAG_ITEM_DEFS[itemId]?.nameTh ?? ''}
          className={className}
        />
      );
    }

    const piece = EQUIP_ICON_PIECE[itemId];
    if (piece) {
      if (piece === 'orb') {
        return <MysticOrbSvg tier={equippedSet} className={className} />;
      }
      if (piece === 'bow') {
        return (
          <ProcessedIcon
            spec={getBowIconSpec(equippedSet)}
            alt={BAG_ITEM_DEFS[itemId]?.nameTh ?? 'ธนูเอลฟ์'}
            className={className}
            fallback={
              <RemoteBagIcon
                logicalPath={getSetPieceIconPath(equippedSet, piece)}
                className={className}
              />
            }
          />
        );
      }
      if (
        characterClass === 'elf' &&
        (piece === 'helm' || piece === 'armor' || piece === 'arms' || piece === 'boots')
      ) {
        return (
          <ProcessedIcon
            spec={getElfPieceIconSpec(piece, equippedSet)}
            alt={BAG_ITEM_DEFS[itemId]?.nameTh ?? 'อุปกรณ์เอลฟ์'}
            className={className}
            fallback={
              <RemoteBagIcon
                logicalPath={getSetPieceIconPath(equippedSet, piece)}
                className={className}
              />
            }
          />
        );
      }
      return (
        <RemoteBagIcon
          logicalPath={getSetPieceIconPath(equippedSet, piece)}
          alt={BAG_ITEM_DEFS[itemId]?.nameTh ?? ''}
          className={className}
        />
      );
    }

    switch (itemId) {
      case 'hp_potion':
        return <RemoteBagIcon logicalPath="/ui/drops/hp-potion.webp" className={className} />;

      case 'exp_potion':
        return <RemoteBagIcon logicalPath="/ui/drops/exp-potion.webp" className={className} />;

      case 'ancient_key':
        return <RemoteBagIcon logicalPath="/ui/drops/ancient-key.webp" className={className} />;

      case 'mana_shard':
        return <RemoteBagIcon logicalPath="/ui/drops/magic-gem.webp" className={className} />;

      case 'magic_scroll':
        return <RemoteBagIcon logicalPath="/ui/drops/magic-scroll.webp" className={className} />;

      case 'warp_scroll':
        return <RemoteBagIcon logicalPath="/ui/drops/warp-scroll.webp" className={className} />;

      case 'transform_scroll':
        return (
          <RemoteBagIcon
            logicalPath={TRANSFORM_SCROLL_ICON_URL}
            alt="ใบคัมภีร์แปลงร่าง"
            className={className}
            fallback={
              <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
                <rect x="10" y="6" width="28" height="36" rx="4" fill="#312e81" stroke="#38bdf8" strokeWidth="2" />
                <path d="M24 12L28 21L36 24L28 27L24 36L20 27L12 24L20 21L24 12Z" fill="#fde047" />
              </svg>
            }
          />
        );

      case 'divine_elixir':
        return (
          <RemoteBagIcon
            logicalPath={DIVINE_ELIXIR_ICON_URL}
            alt="ยาเซราฟิมสวรรค์"
            className={className}
            fallback={
              <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
                <defs>
                  <radialGradient id="elixirGlow" cx="50%" cy="60%" r="50%">
                    <stop offset="0%" stopColor="#e0f2fe" />
                    <stop offset="50%" stopColor="#38bdf8" />
                    <stop offset="100%" stopColor="#1e3a8a" />
                  </radialGradient>
                </defs>
                <path d="M24 4L27 9H21L24 4Z" fill="#fde047" />
                <rect x="19" y="9" width="10" height="4.5" rx="1.2" fill="#d97706" stroke="#fef08a" strokeWidth="1.2" />
                <path
                  d="M20 13.5H28L30 18L37 26.5C38.5 31 35.5 39 24 42C12.5 39 9.5 31 11 26.5L18 18L20 13.5Z"
                  fill="url(#elixirGlow)"
                  stroke="#fef08a"
                  strokeWidth="1.7"
                />
                <path d="M24 22L26 27L31 29L26 31L24 36L22 31L17 29L22 27L24 22Z" fill="#fef9c3" />
              </svg>
            }
          />
        );

      case 'beast_trophy':
        return (
          <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
            <path
              d="M13 13C19 10 27 11 35 17C30 22 29 31 33 40C24 38 17 31 13 13Z"
              fill="#fef3c7"
              stroke="#92400e"
              strokeWidth="1.8"
            />
            <path d="M11 11L19 10L16 18L10 15L11 11Z" fill="#b45309" stroke="#fde68a" strokeWidth="1.2" />
            <path d="M22 19C23 25 25 30 28 35" stroke="#d97706" strokeWidth="1.4" strokeLinecap="round" opacity="0.7" />
          </svg>
        );

      case 'crystal_seal':
        return <RemoteBagIcon logicalPath="/ui/drops/crystal-seal-ore.webp" className={className} />;

      case 'upgrade_stone_normal':
        return <RemoteBagIcon logicalPath="/ui/drops/upgrade-stone-normal.webp" className={className} />;

      case 'upgrade_stone_high':
        return <RemoteBagIcon logicalPath="/ui/drops/upgrade-stone-high.webp" className={className} />;

      case 'upgrade_stone_super':
        return <RemoteBagIcon logicalPath="/ui/drops/upgrade-stone-super.webp" className={className} />;

      case 'mining_gloves':
        return <RemoteBagIcon logicalPath="/ui/drops/mining-gloves.webp" alt="ถุงมือขุดแร่" className={className} />;

      case 'boss_core':
      default:
        return (
          <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
            <defs>
              <radialGradient id="coreGrad" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#fef08a" />
                <stop offset="45%" stopColor="#f97316" />
                <stop offset="100%" stopColor="#7c2d12" />
              </radialGradient>
            </defs>
            <polygon
              points="24,4 32,12 43,16 37,27 40,39 28,37 24,45 20,37 8,39 11,27 5,16 16,12"
              fill="#451a03"
              stroke="#fbbf24"
              strokeWidth="1.5"
            />
            <circle cx="24" cy="24" r="11" fill="url(#coreGrad)" stroke="#fde047" strokeWidth="1.6" />
            <path d="M24 16L27 24L24 32L21 24L24 16Z" fill="#fffbeb" />
          </svg>
        );
    }
  },
);

export const SkillIconBadge: React.FC<{
  icon: SpriteIconSpec | string;
  alt: string;
  className?: string;
}> = React.memo(({ icon, alt, className = 'h-full w-full' }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const isBareToken = typeof icon === 'string' && !icon.includes('/') && !icon.startsWith('http') && !icon.startsWith('data:');

  return (
    <div className={`${className} flex aspect-square items-center justify-center overflow-hidden rounded-[4px]`}>
      {typeof icon === 'string' ? (
        imgFailed || isBareToken ? (
          <div className="flex h-full w-full items-center justify-center rounded-[4px] bg-purple-950/75 text-xs font-black text-purple-200">
            ✦
          </div>
        ) : (
          <img
            src={resolveAssetUrl(icon)}
            alt={alt}
            referrerPolicy="no-referrer"
            draggable={false}
            onError={() => setImgFailed(true)}
            className="h-full w-full rounded-[4px] object-cover select-none"
          />
        )
      ) : (
        <ProcessedIcon spec={icon} alt={alt} className="h-full w-full rounded-[4px]" />
      )}
    </div>
  );
});
