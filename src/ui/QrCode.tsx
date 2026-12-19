import { useMemo } from 'react';
import qrcode from 'qrcode-generator';
import Svg, { Path, Rect } from 'react-native-svg';

export function QrCode({
  value,
  size,
  dark = '#1C1C1E',
  light = '#FFFFFF',
  errorCorrectionLevel = 'M',
}: {
  value: string;
  size: number;
  dark?: string;
  light?: string;
  errorCorrectionLevel?: 'L' | 'M' | 'Q' | 'H';
}) {
  const path = useMemo(() => {
    const code = qrcode(0, errorCorrectionLevel);
    code.addData(value);
    code.make();
    const count = code.getModuleCount();
    const cell = size / count;
    const side = cell.toFixed(2);
    let data = '';
    for (let row = 0; row < count; row++) {
      for (let col = 0; col < count; col++) {
        if (!code.isDark(row, col)) continue;
        data += `M${(col * cell).toFixed(2)} ${(row * cell).toFixed(2)}h${side}v${side}h-${side}z`;
      }
    }
    return data;
  }, [errorCorrectionLevel, size, value]);

  return (
    <Svg width={size} height={size} accessibilityLabel="QR code with the About me profile">
      <Rect width={size} height={size} fill={light} />
      <Path d={path} fill={dark} />
    </Svg>
  );
}
