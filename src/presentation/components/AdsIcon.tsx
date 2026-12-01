import React, { useMemo } from 'react';
import { SvgXml } from 'react-native-svg';
import { ADS_ICON_XML, AdsIconName } from './iconRegistry';
import { useAdsTheme } from '../theme/ThemeContext';

export interface AdsIconProps {
  name: AdsIconName;
  size?: number;
  color?: string;
}

/**
 * Renderiza los iconos vectoriales exportados desde Figma conservando sus proporciones originales.
 */
export function AdsIcon({ name, size = 24, color }: AdsIconProps) {
  const { colors } = useAdsTheme();
  const tint = color ?? colors.primary;

  const xml = useMemo(() => {
    const raw = ADS_ICON_XML[name];
    return raw.replace(
      /stroke="(?:#2F6BFF|#1A314D|#FFFFFF|white)"/gi,
      `stroke="${tint}"`
    );
  }, [name, tint]);

  return <SvgXml xml={xml} width={size} height={size} />;
}
