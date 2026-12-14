import { CalendarClock, ChevronRight, Megaphone, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ElectionSettings } from '../types/votepulse';

interface HeroSectionProps {
  election: ElectionSettings;
  onNavigate: (sectionId: string) => void;
}

interface CountdownParts {
  days: string;
  hours: string;
  minutes: string;
  seconds: string;
  label: string;
}

function computeCountdown(election: ElectionSettings): CountdownParts {
  const now = Date.now();
  const openTime = election.open ? new Date(election.open).getTime() : NaN;
  const closeTime = election.close ? new Date(election.close).getTime() : NaN;

  let target = now + 86400000;
  let label = 'Countdown to Scheduled Polling Window';

  if (!Number.isNaN(openTime) && openTime > now) {
    target = openTime;
    label = 'Time Until Voting Opens';
  } else if (!Number.isNaN(closeTime) && closeTime > now) {
    target = closeTime;
    label = 'Time Remaining Until Polls Close';
  } else if (
    (!Number.isNaN(closeTime) && closeTime <= now) ||
    election.status === 'Voting Closed' ||
    election.status === 'Results Announced'
  ) {
    target = now;
    label = 'Polling Window Concluded';
  }

  const distance = Math.max(0, target - now);
  const days = String(Math.floor(distance / 86400000)).padStart(2, '0');
  const hours = String(Math.floor((distance % 86400000) / 3600000)).padStart(2, '0');
  const minutes = String(Math.floor((distance % 3600000) / 60000)).padStart(2, '0');
  const seconds = String(Math.floor((distance % 60000) / 1000)).padStart(2, '0');

  return { days, hours, minutes, seconds, label };
}

function formatScheduleDate(raw: string): string {
  if (!raw) return 'Not Configured';
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw;
  return parsed.toLocaleString('en-MY', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export function HeroSection({ election, onNavigate }: HeroSectionProps) {
  const [countdown, setCountdown] = useState<CountdownParts>(() => computeCountdown(election));
  const [backdropFailed, setBackdropFailed] = useState(false);
  const [sealFailed, setSealFailed] = useState(false);

  useEffect(() => {
    setCountdown(computeCountdown(election));
    const timer = window.setInterval(() => {
      setCountdown(computeCountdown(election));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [election]);

  return (
    <>
      <section id="home" className="relative overflow-hidden rounded-2xl border border-[#1E3A70] bg-[#0D1F44] text-white">
        {!backdropFailed && (
          <img
            src="/src/assets/images/civic_hero_backdrop_1797237880021.jpg"
            alt="Malaysian civic parliamentary hall at dusk"
            referrerPolicy="no-referrer"
            onError={() => setBackdropFailed(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-35"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-[#0B1A3A]/95 via-[#10234B]/88 to-[#164E9A]/75" />

        <div className="relative z-10 px-6 py-10 sm:px-10 sm:py-14 lg:px-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8 space-y-5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#F4C542] tracking-wide">
              <span>Lembaga Pilihan Raya Malaysia</span>
              <span aria-hidden="true" className="text-white/40">·</span>
              <span className="text-slate-200">{election.name}</span>
              <span aria-hidden="true" className="text-white/40">·</span>
              <span className="text-slate-200">{election.status}</span>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight leading-[1.08] text-white max-w-2xl [text-wrap:balance]">
              Your Vote. Your Voice. Your Future.
            </h1>

            <p className="text-base sm:text-lg text-slate-200 leading-relaxed max-w-2xl">
              Official online election portal of Lembaga Pilihan Raya Malaysia. Review registered
              party manifestos, verify your Roblox voter identity, and cast a secure single-ballot
              submission.
            </p>

            {/* Countdown Strip */}
            <div className="pt-2">
              <p className="text-xs font-medium text-slate-300 mb-2.5 flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-[#F4C542]" />
                <span>{countdown.label}</span>
              </p>
              <div className="grid grid-cols-4 gap-3 max-w-md">
                {[
                  { value: countdown.days, unit: 'Days' },
                  { value: countdown.hours, unit: 'Hours' },
                  { value: countdown.minutes, unit: 'Minutes' },
                  { value: countdown.seconds, unit: 'Seconds' },
                ].map((slot) => (
                  <div
                    key={slot.unit}
                    className="bg-white/10 backdrop-blur-sm border border-white/15 rounded-xl px-3 py-3 text-center"
                  >
                    <strong className="block font-mono text-2xl sm:text-3xl font-semibold text-white tabular-nums">
                      {slot.value}
                    </strong>
                    <span className="text-xs text-slate-300 mt-0.5 block">{slot.unit}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* CTAs */}
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('verification')}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-[#0D1F44] bg-[#F4C542] rounded-lg hover:bg-[#f7d060] transition-colors duration-150 min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
              >
                <span>Check Voter Status</span>
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('parties')}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-white/10 border border-white/25 rounded-lg hover:bg-white/20 transition-colors duration-150 min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4C542] cursor-pointer"
              >
                <span>View Political Parties</span>
              </button>
            </div>
          </div>

          {/* Institutional Seal Panel */}
          <div className="lg:col-span-4 flex flex-col items-center lg:items-end justify-center">
            <div className="w-full max-w-[260px] bg-[#0B1836]/80 border border-white/15 rounded-xl p-6 text-center">
              {!sealFailed ? (
                <img
                  src="/src/assets/images/lpr_official_seal_1797237878467.jpg"
                  alt="Official Lembaga Pilihan Raya Malaysia Seal"
                  referrerPolicy="no-referrer"
                  onError={() => setSealFailed(true)}
                  className="w-28 h-28 mx-auto rounded-lg object-cover border border-[#F4C542]/40 mb-4"
                />
              ) : (
                <div className="w-28 h-28 mx-auto rounded-lg bg-[#164E9A]/40 border border-[#F4C542]/40 flex items-center justify-center mb-4">
                  <ShieldCheck className="w-12 h-12 text-[#F4C542]" />
                </div>
              )}
              <p className="font-display text-base font-semibold text-white">
                Lembaga Pilihan Raya Malaysia
              </p>
              <p className="text-xs text-slate-300 mt-1">
                Verified Digital Ballot Authority
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Announcement Notice */}
      <div className="mt-5 rounded-xl bg-[#FFFBEB] border border-[#F3D77D] px-5 py-4 flex items-start gap-3 text-sm text-[#4A3800]">
        <Megaphone className="w-4 h-4 text-[#9A6B00] shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold text-[#3A2B00]">Election Announcement: </span>
          <span>{election.announcement || 'Election information will be announced by LPR.'}</span>
        </div>
      </div>

      {/* Election Information Strip */}
      <section id="election" className="mt-10 scroll-mt-24">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#10234B]">
            Election Information
          </h2>
          <span className="text-xs font-medium text-slate-500">
            Session Schedule · Official LPR Registry
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">Election Session</p>
            <p className="mt-1.5 text-lg font-semibold text-[#10234B]">{election.name}</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">Election Status</p>
            <p className="mt-1.5 text-lg font-semibold text-[#164E9A]">{election.status}</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">Voting Opens</p>
            <p className="mt-1.5 text-base font-semibold text-[#10234B] tabular-nums">
              {formatScheduleDate(election.open)}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">Voting Closes</p>
            <p className="mt-1.5 text-base font-semibold text-[#10234B] tabular-nums">
              {formatScheduleDate(election.close)}
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
