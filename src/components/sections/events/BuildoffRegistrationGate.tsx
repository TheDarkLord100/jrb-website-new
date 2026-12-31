'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import BuildoffRegistrationForm from '@/components/sections/events/BuildoffRegistrationForm';
import {
  BUILDOFF_REGISTRATION_DEADLINE_ISO,
  BUILDOFF_REGISTRATION_OPEN,
} from '@/lib/buildoffConfig';

const DEADLINE_MS = new Date(BUILDOFF_REGISTRATION_DEADLINE_ISO).getTime();

export default function BuildoffRegistrationGate({ initialOpen }: { initialOpen: boolean }) {
  const [isOpen, setIsOpen] = useState(initialOpen);

  useEffect(() => {
    if (!BUILDOFF_REGISTRATION_OPEN) {
      setIsOpen(false);
      return;
    }

    const check = () => {
      if (Date.now() > DEADLINE_MS) {
        setIsOpen(false);
      }
    };

    check();
    const id = setInterval(check, 1000);
    return () => clearInterval(id);
  }, []);

  if (isOpen) {
    return <BuildoffRegistrationForm />;
  }

  return (
    <div className="py-6 text-center">
      <h2 className="font-serif text-2xl font-bold text-[#001A23]">Registrations are closed</h2>
      <p className="mt-3 text-sm leading-relaxed text-gray-600">
        Thank you for your interest in BuildOff 2026. Registered teams will receive updates by email
        and on the{' '}
        <Link
          href="/events/buildoff"
          className="font-semibold text-amber-700 underline underline-offset-4 hover:text-[#23232A]"
        >
          event page
        </Link>
        .
      </p>
    </div>
  );
}
