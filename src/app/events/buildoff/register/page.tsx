import Link from 'next/link';
import BuildoffRegistrationForm from '@/components/sections/events/BuildoffRegistrationForm';
import { buildMetadata } from '@/lib/metadata';
import { BUILDOFF_REGISTRATION_DEADLINE, BUILDOFF_REGISTRATION_OPEN } from '@/lib/buildoffConfig';

export const metadata = buildMetadata({
  title: 'Register — BuildOff 2026',
  description:
    'Register your college team of 3–5 students for BuildOff 2026, CoE-BIRD’s autonomous robotics challenge.',
  path: '/events/buildoff/register',
});

export default function BuildoffRegisterPage() {
  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      {/* HEADER BANNER — matches BuildOff Hero */}
      <section className="relative w-full overflow-hidden border-b border-[#E4DFD2] bg-[#FAF7EF]">
        <div className="absolute inset-x-0 top-0 h-1 bg-[#FFC433]" />
        <img
          src="/Assets/buildoff/buildoff-circuit-pattern.svg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute -top-10 right-0 hidden w-[560px] lg:block"
        />

        <div className="relative mx-auto max-w-[75rem] px-5 py-12 sm:py-16">
          <Link
            href="/events/buildoff"
            className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-[0.15em] text-amber-700 uppercase transition-colors hover:text-[#23232A]"
          >
            ← Back to BuildOff 2026
          </Link>

          <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="mt-2 font-serif text-3xl font-bold text-[#23232A] sm:text-4xl">
                Team Registration
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-gray-600 sm:text-base">
                Register your team for Phase 1 of BuildOff 2026. Open to full-time students of any
                recognised college, university or institute in India. Registration closes on{' '}
                {BUILDOFF_REGISTRATION_DEADLINE}, or earlier if all places are filled.
              </p>
            </div>

            <img
              src="/Assets/buildoff/buildoff-logo.svg"
              alt="BuildOff 2026"
              className="hidden h-12 w-auto sm:block"
            />
          </div>
        </div>
      </section>

      {/* FORM + SIDEBAR — matches BuildOff About grid */}
      <section className="mx-auto max-w-[75rem] px-5 pt-12">
        <div className="grid gap-10 lg:grid-cols-[1fr_340px]">
          <div className="border-t-2 border-[#FFC433] bg-white p-6 shadow-sm ring-1 ring-[#E4DFD2] sm:p-10">
            {BUILDOFF_REGISTRATION_OPEN ? (
              <BuildoffRegistrationForm />
            ) : (
              <div className="py-6 text-center">
                <h2 className="font-serif text-2xl font-bold text-[#001A23]">
                  Registrations are closed
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-gray-600">
                  Thank you for your interest in BuildOff 2026. Registered teams will receive
                  updates by email and on the{' '}
                  <Link
                    href="/events/buildoff"
                    className="font-semibold text-amber-700 underline underline-offset-4 hover:text-[#23232A]"
                  >
                    event page
                  </Link>
                  .
                </p>
              </div>
            )}
          </div>

          <aside className="flex flex-col gap-6">
            <div className="border-t-2 border-[#23232A] bg-white p-6 shadow-sm ring-1 ring-[#E4DFD2]">
              <p className="text-xs font-semibold tracking-[0.2em] text-amber-700 uppercase">
                Before you register
              </p>
              <ul className="mt-4 space-y-3 text-sm leading-relaxed text-gray-600">
                <li className="border-l-2 border-[#FFC433] pl-3">
                  <strong className="text-[#001A23]">Team size:</strong> 3 to 5 full-time students,
                  all from the same institution. Each student can be on only one team.
                </li>
                <li className="border-l-2 border-[#FFC433] pl-3">
                  <strong className="text-[#001A23]">Team is final:</strong> Members, the Team
                  Leader and the registered email cannot be changed after registration.
                </li>
                <li className="border-l-2 border-[#FFC433] pl-3">
                  <strong className="text-[#001A23]">Registration fee:</strong> ₹1,000 per team for
                  IIT Delhi teams and ₹2,500 per team for other institutions, non-refundable. After
                  we verify your registration, the Team Leader receives a confirmation email with
                  the payment details.
                </li>
                <li className="border-l-2 border-[#FFC433] pl-3">
                  <strong className="text-[#001A23]">IIT Delhi teams:</strong> The Team Leader must
                  use a valid <span className="font-mono text-xs text-[#23232A]">@iitd.ac.in</span>{' '}
                  address.
                </li>
                <li className="border-l-2 border-[#FFC433] pl-3">
                  <strong className="text-[#001A23]">Other institutions:</strong> Keep a valid
                  student ID card (JPG, PNG or PDF, max 3 MB) ready for every team member. ID cards
                  are used only to verify eligibility.
                </li>
                <li className="border-l-2 border-[#FFC433] pl-3">
                  <strong className="text-[#001A23]">Fully online:</strong> Phase 1 (January – March
                  2027) runs in simulation, and all rounds and tutorial sessions are online.
                </li>
              </ul>
            </div>

            <div className="border border-dashed border-gray-300 bg-[#FAF7EF] p-6">
              <p className="text-xs font-semibold tracking-[0.15em] text-[#23232A] uppercase">
                Need help?
              </p>
              <p className="mt-2 text-sm leading-relaxed text-gray-600">
                Facing an issue with registration or ID uploads? Reach out to the student
                coordinator at{' '}
                <a
                  href="mailto:jrb252024@iitd.ac.in"
                  className="font-semibold text-amber-700 underline underline-offset-4 hover:text-[#23232A]"
                >
                  jrb252024@iitd.ac.in
                </a>
                .
              </p>
            </div>
          </aside>
        </div>
      </section>
    </div>
  );
}
