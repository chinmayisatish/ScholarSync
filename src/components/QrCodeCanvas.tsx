import QRCode from 'qrcode';
import { useEffect, useState } from 'react';

interface QrCodeCanvasProps {
  value: string;
  size?: number;
  className?: string;
}

export function QrCodeCanvas({ value, size = 160, className = '' }: QrCodeCanvasProps) {
  const [src, setSrc] = useState<string>('');

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, {
      width: size * 2,
      margin: 1,
      color: {
        dark: '#3E1F1F',
        light: '#FDF9F5',
      },
    })
      .then((url) => {
        if (active) setSrc(url);
      })
      .catch(() => {
        if (active) setSrc('');
      });
    return () => {
      active = false;
    };
  }, [value, size]);

  if (!src) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`rounded-lg bg-[#F0E3D6] animate-pulse ${className}`}
      />
    );
  }

  return (
    <img
      src={src}
      alt={`QR code for ${value}`}
      width={size}
      height={size}
      className={`rounded-md border border-[#E5D4C5] bg-[#FDF9F5] p-1.5 ${className}`}
    />
  );
}
