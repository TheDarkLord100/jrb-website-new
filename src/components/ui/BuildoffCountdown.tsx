'use client';

import { useEffect, useState } from 'react';
import { BUILDOFF_REGISTRATION_DEADLINE_ISO } from '@/lib/buildoffConfig';

const DEADLINE_MS = new Date(BUILDOFF_REGISTRATION_DEADLINE_ISO).getTime();

function formatRemaining(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return [hours, minutes, seconds].map((unit) => String(unit).padStart(2, '0')).join(':');
}

interface BuildoffCountdownProps {
  className?: string;
}

export default function BuildoffCountdown({ className = '' }: BuildoffCountdownProps) {
  const [timeLeft, setTimeLeft] = useState<string | null>(null);

  useEffect(() => {
    const update = () => {
      const diff = DEADLINE_MS - Date.now();
      setTimeLeft(diff <= 0 ? '00:00:00' : formatRemaining(diff));
    };

    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <span
      className={`inline-block bg-[#23232A] px-2 py-0.5 font-mono text-xs font-semibold tracking-wider text-[#FFC433] tabular-nums ${className}`}
      aria-label="Time remaining until registration closes"
    >
      {timeLeft ?? '--:--:--'}
    </span>
  );
}
