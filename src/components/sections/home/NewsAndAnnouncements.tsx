'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useAnnouncements } from '@/lib/hooks/useAnnouncements';
import { formatAnnouncementDate } from '@/lib/announcements';
import { stripMarkdownPreview } from '@/lib/stripMarkdown';
import AnnouncementModal from '@/components/ui/AnnouncementModal';
import SectionHeading from '@/components/ui/SectionHeading';
import type { Announcement } from '@/types/announcement';

const MAX_VISIBLE = 6;

const TYPE_LABELS: Record<Announcement['type'], string> = {
  news: 'News',
  event: 'Event',
  admission: 'Admissions',
  buildoff: 'Buildoff',
};

function NewsSkeleton() {
  return (
    <div className="grid animate-pulse gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 6 }).map((_, i) => (
        <div
          key={i}
          className="border-t-2 border-gray-200 bg-white p-5 shadow-sm ring-1 ring-gray-100"
        >
          <div className="h-3 w-24 rounded bg-gray-100" />
          <div className="mt-3 h-4 w-3/4 rounded bg-gray-200" />
          <div className="mt-2 h-3 w-full rounded bg-gray-100" />
          <div className="mt-1 h-3 w-2/3 rounded bg-gray-100" />
        </div>
      ))}
    </div>
  );
}

export default function NewsAndAnnouncements({
  initialItems = [],
}: {
  initialItems?: Announcement[];
}) {
  const { items, error } = useAnnouncements(initialItems);
  const [modalItem, setModalItem] = useState<Announcement | null>(null);

  const important = items?.filter((item) => item.is_important) ?? [];
  const normal = items?.filter((item) => !item.is_important) ?? [];

  const total = items?.length ?? 0;
  const showViewAll = total > MAX_VISIBLE;
  const normalVisible = normal.slice(0, Math.max(0, MAX_VISIBLE - important.length));

  return (
    <section className="bg-gray-50 py-20">
      <div className="mx-auto max-w-[75rem] px-5">
        <SectionHeading eyebrow="News" title="News & Events" />

        {/* Featured Event: BuildOff 2026 */}
        <div className="mb-8">
          <p className="mb-2.5 text-xs font-semibold tracking-[0.2em] text-amber-700 uppercase">
            Featured Event
          </p>
          <Link
            href="/events/buildoff"
            className="group relative block overflow-hidden border-t-4 border-[#FFC433] bg-[#FAF7EF] shadow-sm ring-1 ring-[#E4DFD2] transition-shadow hover:shadow-md"
          >
            <img
              src="/Assets/buildoff/buildoff-circuit-pattern.svg"
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute -top-10 -right-12 hidden w-[420px] md:block"
            />

            <div className="relative grid items-center gap-6 p-6 sm:p-8 lg:grid-cols-[1.35fr_0.65fr] lg:p-10">
              <div>
                <img
                  src="/Assets/buildoff/buildoff-logo.svg"
                  alt="BuildOff 2026"
                  className="h-10 w-auto sm:h-12"
                />

                <h3 className="mt-3 font-serif text-xl font-bold text-[#001A23] sm:text-2xl">
                  The Autonomous Garbage-Collecting Robot Challenge
                </h3>

                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-gray-600">
                  Design and prove an autonomous mobile manipulator in simulation, then take it to
                  the real world. Open to teams of 3–5 students across all Indian
                  colleges/universities.
                </p>

                <div className="mt-5 flex flex-col items-start gap-2 sm:mt-6 sm:flex-row sm:items-center sm:gap-4">
                  <span className="inline-flex shrink-0 items-center gap-1.5 bg-[#23232A] px-5 py-2.5 text-sm font-semibold whitespace-nowrap text-white transition-colors group-hover:bg-black sm:px-6">
                    View details <span className="text-[#FFC433]">→</span>
                  </span>
                  <span className="text-[11px] font-semibold tracking-wide text-gray-500 uppercase sm:text-xs">
                    Registrations open until 31 December 2026
                  </span>
                </div>
              </div>

              <div className="flex justify-center lg:justify-end">
                <img
                  src="/Assets/buildoff/buildoff-robot.svg"
                  alt=""
                  aria-hidden="true"
                  className="h-auto w-[150px] transition-transform duration-300 group-hover:scale-[1.03] sm:w-[200px] lg:w-[230px]"
                />
              </div>
            </div>
          </Link>
        </div>

        {error && (
          <p className="text-center text-gray-500">
            Couldn't load news & events right now. Please try again shortly.
          </p>
        )}

        {!error && items === null && <NewsSkeleton />}

        {!error && items !== null && (
          <>
            {important.length > 0 && (
              <div className="mb-6 flex flex-col gap-3">
                {important.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setModalItem(item)}
                    className="flex flex-col gap-1 border-l-2 border-amber-400 bg-amber-50/60 p-4 text-left transition-colors hover:bg-amber-50 sm:flex-row sm:items-center sm:gap-4"
                  >
                    <span className="flex items-center gap-2 whitespace-nowrap">
                      <span className="text-[10px] font-bold tracking-wide text-amber-700 uppercase">
                        {TYPE_LABELS[item.type]}
                      </span>
                      <span className="text-xs font-semibold text-amber-700">
                        {formatAnnouncementDate(item.date)}
                      </span>
                    </span>
                    <span className="font-serif font-semibold text-[#001A23]">{item.title}</span>
                  </button>
                ))}
              </div>
            )}

            {total === 0 && <p className="text-center text-gray-500">No announcements available</p>}

            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {normalVisible.map((item) => (
                <button
                  key={item.id}
                  onClick={() => setModalItem(item)}
                  className="flex flex-col border-t-2 border-amber-400 bg-white p-5 text-left shadow-sm ring-1 ring-gray-100 transition-shadow hover:shadow-md"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold tracking-wide text-amber-600 uppercase">
                      {TYPE_LABELS[item.type]}
                    </span>
                    <span className="text-gray-300">•</span>
                    <span className="text-xs font-semibold text-gray-400">
                      {formatAnnouncementDate(item.date)}
                    </span>
                  </div>
                  <span className="mt-2 font-serif font-semibold text-[#001A23]">{item.title}</span>
                  <p className="mt-2 line-clamp-2 text-sm text-gray-600">
                    {stripMarkdownPreview(item.description)}
                  </p>
                </button>
              ))}
            </div>
          </>
        )}

        {showViewAll && (
          <div className="mt-10 text-center">
            <Link
              href="/events"
              className="inline-block border border-gray-300 px-6 py-2.5 text-sm font-medium text-[#001A23] transition-colors hover:border-amber-400 hover:text-amber-700"
            >
              View All →
            </Link>
          </div>
        )}
      </div>

      <AnnouncementModal item={modalItem} onClose={() => setModalItem(null)} />
    </section>
  );
}
