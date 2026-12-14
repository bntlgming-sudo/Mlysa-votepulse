import { useState } from 'react';
import type { PoliticalParty } from '../types/votepulse';

interface PartiesManifestoSectionProps {
  parties: PoliticalParty[];
}

export function PartiesManifestoSection({ parties }: PartiesManifestoSectionProps) {
  const [selectedPartyId, setSelectedPartyId] = useState<string>('all');

  const filteredParties =
    selectedPartyId === 'all'
      ? parties
      : parties.filter((party) => party.id === selectedPartyId);

  return (
    <>
      {/* Registered Political Parties */}
      <section id="parties" className="mt-12 scroll-mt-24">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#10234B]">
            Registered Political Parties
          </h2>
          <span className="text-xs font-medium text-slate-500 tabular-nums">
            {parties.length} Registered Contenders
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {parties.map((party, index) => (
            <article
              key={party.id}
              className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between transition-colors hover:border-[#164E9A]/40"
            >
              <div>
                <div className="flex items-start justify-between gap-4 mb-4">
                  <div className="w-14 h-14 rounded-xl bg-[#EAF0FA] border border-[#164E9A]/15 flex items-center justify-center font-mono text-sm font-bold text-[#10234B] shrink-0">
                    {party.logo || party.short}
                  </div>
                  <span className="font-mono text-xs text-slate-400 tabular-nums">
                    Ballot #{String(index + 1).padStart(2, '0')}
                  </span>
                </div>

                <h3 className="text-lg font-semibold text-[#10234B] leading-snug">
                  {party.name}
                </h3>

                <p className="mt-1 text-xs font-medium text-slate-500">
                  <span>{party.short}</span>
                  <span aria-hidden="true" className="mx-1.5">·</span>
                  <span>President: {party.president}</span>
                </p>

                <p className="mt-4 text-sm text-slate-700 leading-relaxed">
                  {party.manifesto}
                </p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Manifesto Comparison */}
      <section id="manifesto" className="mt-12 scroll-mt-24">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#10234B]">
              Manifesto Comparison
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Review policy pledges across all registered parties or inspect a single platform.
            </p>
          </div>

          <div className="w-full sm:w-64">
            <label
              htmlFor="manifesto-party-select"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Select Political Party
            </label>
            <select
              id="manifesto-party-select"
              value={selectedPartyId}
              onChange={(e) => setSelectedPartyId(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-[#10234B] focus:outline-none focus:ring-2 focus:ring-[#164E9A]"
            >
              <option value="all">All Parties ({parties.length})</option>
              {parties.map((party) => (
                <option key={party.id} value={party.id}>
                  {party.short} — {party.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
          {filteredParties.map((party) => (
            <div key={party.id} className="p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-base sm:text-lg font-semibold text-[#10234B]">
                  {party.name}
                </h3>
                <span className="font-mono text-xs font-medium text-[#164E9A]">
                  {party.short} · {party.president}
                </span>
              </div>
              <p className="mt-2.5 text-sm text-slate-700 leading-relaxed max-w-3xl">
                {party.manifesto}
              </p>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
