import type { ReactNode } from 'react';
import type { LocalizedText } from '../../../platform/types';

export type CornerMarkKind = 'dot' | 'diamond' | 'tri' | 'bar';

export interface TileIconDef {
  id: string;
  name: LocalizedText;
  tileBg: string;
  tileBorder: string;
  tileShadow: string;
  frameAccent: string;
  cornerMark: CornerMarkKind;
  renderSvg: (className?: string) => ReactNode;
}
