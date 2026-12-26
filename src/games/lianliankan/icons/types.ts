import type { ReactNode } from 'react';
import type { LocalizedText } from '../../../platform/types';

export interface TileIconDef {
  id: string;
  name: LocalizedText;
  tileBg: string;
  tileBorder: string;
  tileShadow: string;
  renderSvg: (className?: string) => ReactNode;
}
