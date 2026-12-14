import { ExternalLink } from 'lucide-react';
import { useState } from 'react';
import type { AdvertisementConfig, PublicResultsPayload } from '../types/votepulse';

interface ResultsSectionProps {
  results: PublicResultsPayload;
  advertisement: AdvertisementConfig;
}

function isSafeHttpUrl(raw: string): boolean {
  if (!raw) return false;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function ResultsSection({ results, advertisement }: ResultsSectionProps) {
  const [adImageFailed, setAdImageFailed] = useState(false);

  const hasValidAd =
    advertisement.enabled &&
    Boolean(advertisement.title) &&
    (!advertisement.linkUrl || isSafeHttpUrl(advertisement.linkUrl));

  const showResultsTable = results.visibility !== 'Not Published';
  const topVotes = results.tallies.length > 0 ? results.tallies[0].votes : 0;

  return (
    <>
      {/* Advertisement Slot (when configured and enabled by Admin) */}
      {hasValidAd && (
        <section className="mt-12">
          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row items-center justify-between gap-5">
            <div className="flex items-center gap-4 min-w-0">
              {advertisement.imageUrl &&
              isSafeHttpUrl(advertisement.imageUrl) &&
              !adImageFailed ? (
                <img
                  src={advertisement.imageUrl}
                  alt={advertisement.title}
                  referrerPolicy="no-referrer"
                  onError={() => setAdImageFailed(true)}
                  className="w-24 h-16 rounded-lg object-cover border border-slate-200 shrink-0"
                />
              ) : null}
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500">Civic Notice</p>
                <p className="text-base font-semibold text-[#10234B] truncate">
                  {advertisement.title}
                </p>
              </div>
            </div>

            {advertisement.linkUrl && isSafeHttpUrl(advertisement.linkUrl) && (
              <a
                href={advertisement.linkUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#164E9A] bg-[#EAF0FA] rounded-lg hover:bg-[#dce6f7] transition-colors whitespace-nowrap shrink-0"
              >
                <span>View Notice</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </section>
      )}

      {/* Election Results */}
      <section id="results" className="mt-12 scroll-mt-24">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#10234B]">
              Election Results
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              <span>Publication Status: {results.visibility}</span>
              {results.updatedAt && (
                <>
                  <span aria-hidden="true" className="mx-2">·</span>
                  <span className="tabular-nums">
                    Updated {new Date(results.updatedAt).toLocaleString('en-MY')}
                  </span>
                </>
              )}
            </p>
          </div>
          {showResultsTable && (
            <span className="font-mono text-sm font-semibold text-[#10234B] tabular-nums">
              Total Ballots: {results.totalVotes}
            </span>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          {!showResultsTable ? (
            <div className="py-6">
              <h3 className="text-lg font-semibold text-[#10234B]">Results Not Announced</h3>
              <p className="text-sm text-slate-600 mt-1.5 max-w-xl">
                Official results will be published here by Lembaga Pilihan Raya Malaysia once ballot
                verification and counting are authorized.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Visual Vote Share Bars */}
              <div className="space-y-4">
                {results.tallies.map((entry) => {
                  const isLeading = topVotes > 0 && entry.votes === topVotes;
                  return (
                    <div key={entry.partyId} className="space-y-1.5">
                      <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                        <div className="flex items-baseline gap-2">
                          <span className="font-semibold text-[#10234B]">{entry.name}</span>
                          <span className="font-mono text-xs text-slate-500">{entry.short}</span>
                          {isLeading && (
                            <span className="text-xs font-semibold text-[#164E9A]">
                              · Leading
                            </span>
                          )}
                        </div>
                        <span className="font-mono text-sm font-semibold text-[#10234B] tabular-nums">
                          {entry.votes} votes ({entry.percentage.toFixed(1)}%)
                        </span>
                      </div>

                      <div className="w-full h-3 bg-slate-100 rounded-md overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 ${
                            isLeading ? 'bg-[#164E9A]' : 'bg-slate-400'
                          }`}
                          style={{ width: `${Math.min(100, entry.percentage)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Tabular Results Table */}
              <div className="overflow-x-auto pt-2">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-[#F6F8FB] text-slate-700">
                      <th className="py-3 px-4 text-left font-semibold">Party</th>
                      <th className="py-3 px-4 text-left font-semibold">Code</th>
                      <th className="py-3 px-4 text-right font-semibold">Votes</th>
                      <th className="py-3 px-4 text-right font-semibold">Share</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {results.tallies.map((entry) => (
                      <tr key={entry.partyId} className="hover:bg-slate-50/80">
                        <td className="py-3 px-4 font-medium text-[#10234B]">{entry.name}</td>
                        <td className="py-3 px-4 font-mono text-xs text-slate-600">
                          {entry.short}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[#10234B]">
                          {entry.votes}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                          {entry.percentage.toFixed(1)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
