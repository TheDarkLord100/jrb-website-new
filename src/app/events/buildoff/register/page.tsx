import Link from 'next/link';
import BuildoffRegistrationForm from '@/components/sections/events/BuildoffRegistrationForm';
import { buildMetadata } from '@/lib/metadata';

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
                Register your team for Phase 1 of BuildOff 2026. Open to currently enrolled students
                across IIT Delhi and other colleges (UG, PG, and PhD programmes).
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
            <BuildoffRegistrationForm />
          </div>

          <aside className="flex flex-col gap-6">
            <div className="border-t-2 border-[#23232A] bg-white p-6 shadow-sm ring-1 ring-[#E4DFD2]">
              <p className="text-xs font-semibold tracking-[0.2em] text-amber-700 uppercase">
                Before you register
              </p>
              <ul className="mt-4 space-y-3 text-sm leading-relaxed text-gray-600">
                <li className="border-l-2 border-[#FFC433] pl-3">
                  <strong className="text-[#001A23]">Team size:</strong> 3 to 5 currently enrolled
                  students from the same college or university.
                </li>
                <li className="border-l-2 border-[#FFC433] pl-3">
                  <strong className="text-[#001A23]">Registration fee:</strong> ₹1,000 per team for
                  IIT Delhi students and ₹2,500 per team for external colleges (payment details will
                  be shared with the captain after registration).
                </li>
                <li className="border-l-2 border-[#FFC433] pl-3">
                  <strong className="text-[#001A23]">IIT Delhi teams:</strong> Captain must use a
                  valid <span className="font-mono text-xs text-[#23232A]">@iitd.ac.in</span>{' '}
                  address for all round communications.
                </li>
                <li className="border-l-2 border-[#FFC433] pl-3">
                  <strong className="text-[#001A23]">External college teams:</strong> Keep valid
                  college ID cards (JPG, PNG, or PDF · max 3 MB each) ready for every team member.
                </li>
                <li className="border-l-2 border-[#FFC433] pl-3">
                  <strong className="text-[#001A23]">No hardware needed yet:</strong> Phase 1
                  (Dec–Mar) runs completely in simulation.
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
