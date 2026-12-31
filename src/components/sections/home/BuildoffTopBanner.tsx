import Link from 'next/link';
import BuildoffCountdown from '@/components/ui/BuildoffCountdown';
import { BUILDOFF_REGISTRATION_OPEN } from '@/lib/buildoffConfig';

export default function BuildoffTopBanner() {
  if (!BUILDOFF_REGISTRATION_OPEN) return null;

  return (
    <div className="sticky top-16 z-40 border-t-2 border-b-4 border-[#FFC433] bg-amber-50 px-4 py-2.5 text-center text-xs text-[#23232A] shadow-xs sm:text-[13px]">
      <div className="mx-auto flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
        <span className="font-bold text-[#001A23]">BuildOff 2026 · Registrations close in</span>
        <BuildoffCountdown />

        <span className="hidden text-[#E4DFD2] lg:inline" aria-hidden="true">
          |
        </span>

        <span className="hidden text-gray-600 lg:inline">
          Teams of 3–5 students (open to all Indian colleges/universities)
        </span>

        <Link
          href="/events/buildoff"
          className="font-semibold text-amber-700 underline underline-offset-4 transition-colors hover:text-black"
        >
          View details →
        </Link>
      </div>
    </div>
  );
}
