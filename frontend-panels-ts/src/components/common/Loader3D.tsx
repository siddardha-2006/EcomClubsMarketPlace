import React from 'react';

interface Loader3DProps {
  size?: 'sm' | 'md' | 'lg';
  variant?: 'maroon' | 'light';
  label?: string;
  inline?: boolean;
}

const SIZE_MAP = {
  sm: { box: 20, half: 10 },
  md: { box: 36, half: 18 },
  lg: { box: 48, half: 24 },
} as const;

/**
 * Pure CSS 3D rotating isometric cube loader & decorative 3D UI accent.
 */
export const Loader3D: React.FC<Loader3DProps> = ({
  size = 'md',
  variant = 'maroon',
  label,
  inline = false,
}) => {
  const { box, half } = SIZE_MAP[size];

  const faceColors =
    variant === 'light'
      ? {
          front: 'bg-white/95 border border-white',
          back: 'bg-white/75 border border-white/80',
          right: 'bg-maroon-tint/90 border border-white/80',
          left: 'bg-white/85 border border-white/80',
          top: 'bg-white border border-white',
          bottom: 'bg-maroon-tint/75 border border-white/70',
        }
      : {
          front: 'bg-maroon border border-maroon-deep/40',
          back: 'bg-maroon-deep border border-maroon-deep/50',
          right: 'bg-maroon-tint border border-maroon/35',
          left: 'bg-maroon/85 border border-maroon-deep/40',
          top: 'bg-white border border-maroon/40',
          bottom: 'bg-maroon-deep/90 border border-maroon-deep/50',
        };

  const cube = (
    <div
      className="scene-3d flex items-center justify-center shrink-0"
      style={{ width: box + 12, height: box + 12 }}
      aria-hidden="true"
    >
      <div className="cube-3d" style={{ width: box, height: box }}>
        <div
          className={`cube-3d-face ${faceColors.front}`}
          style={{ transform: `translateZ(${half}px)` }}
        />
        <div
          className={`cube-3d-face ${faceColors.back}`}
          style={{ transform: `rotateY(180deg) translateZ(${half}px)` }}
        />
        <div
          className={`cube-3d-face ${faceColors.right}`}
          style={{ transform: `rotateY(90deg) translateZ(${half}px)` }}
        />
        <div
          className={`cube-3d-face ${faceColors.left}`}
          style={{ transform: `rotateY(-90deg) translateZ(${half}px)` }}
        />
        <div
          className={`cube-3d-face ${faceColors.top}`}
          style={{ transform: `rotateX(90deg) translateZ(${half}px)` }}
        />
        <div
          className={`cube-3d-face ${faceColors.bottom}`}
          style={{ transform: `rotateX(-90deg) translateZ(${half}px)` }}
        />
      </div>
    </div>
  );

  if (inline) {
    return (
      <span className="inline-flex items-center gap-2">
        {cube}
        {label && <span>{label}</span>}
      </span>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center gap-3">
      {cube}
      {label && <p className="text-sm font-medium text-muted-slate">{label}</p>}
    </div>
  );
};
