import { useCallback, useEffect, useState } from 'react';
import { AdminPortalSection } from './components/AdminPortalSection';
import { HeroSection } from './components/HeroSection';
import { PartiesManifestoSection } from './components/PartiesManifestoSection';
import { ResultsSection } from './components/ResultsSection';
import { TopBar } from './components/TopBar';
import { RobloxVerificationCard, VotingPortalPage } from './components/VoterPollingSection';
import type { PublicPortalData, VoterProfile } from './types/votepulse';

const INITIAL_PORTAL_DATA: PublicPortalData = {
  election: {
    name: 'PRU MLYSA 2026',
    announcement: 'Election information will be announced by LPR.',
    open: '',
    close: '',
    status: 'Voting Scheduled',
  },
  parties: [
    {
      id: 'party-pwn',
      name: 'Parti Wawasan Negara',
      short: 'PWN',
      president: 'President Not Assigned',
      manifesto: 'Economic development and national progress.',
      logo: 'PWN',
    },
    {
      id: 'party-prm',
      name: 'Parti Rakyat Malaysia',
      short: 'PRM',
      president: 'President Not Assigned',
      manifesto: 'Public welfare and infrastructure development.',
      logo: 'PRM',
    },
    {
      id: 'party-psp',
      name: 'Parti Sejahtera Perpaduan',
      short: 'PSP',
      president: 'President Not Assigned',
      manifesto: 'Unity, security and good governance.',
      logo: 'PSP',
    },
  ],
  advertisement: {
    title: '',
    imageUrl: '',
    linkUrl: '',
    enabled: false,
  },
  results: {
    visibility: 'Not Published',
    updatedAt: null,
    totalVotes: 0,
    tallies: [],
  },
  stats: {
    registeredVoters: 0,
    verifiedVoters: 0,
    votesSubmitted: 0,
    partyCount: 3,
  },
};

export default function App() {
  const [portal, setPortal] = useState<PublicPortalData>(INITIAL_PORTAL_DATA);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<'portal' | 'voting'>('portal');
  const [verifiedVoter, setVerifiedVoter] = useState<VoterProfile | null>(null);
  const [voterToken, setVoterToken] = useState<string | null>(null);

  const fetchPortal = useCallback(async () => {
    try {
      const resp = await fetch('/api/portal');
      if (!resp.ok) {
        setLoadError('Unable to load latest election portal configuration.');
        return;
      }
      const data = (await resp.json()) as PublicPortalData;
      setPortal(data);
      setLoadError(null);
    } catch {
      setLoadError('Unable to reach VotePulse server.');
    }
  }, []);

  useEffect(() => {
    void fetchPortal();
  }, [fetchPortal]);

  const handleNavigateSection = (sectionId: string) => {
    if (viewMode === 'voting') {
      setViewMode('portal');
      window.requestAnimationFrame(() => {
        window.setTimeout(() => {
          document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 60);
      });
      return;
    }

    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleVoterVerified = (voter: VoterProfile, token: string) => {
    setVerifiedVoter(voter);
    setVoterToken(token);
    setViewMode('voting');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleEnterVotingPortal = () => {
    if (verifiedVoter?.verified && voterToken) {
      setViewMode('voting');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleReturnMainPortal = () => {
    setViewMode('portal');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FB] text-[#17243B]">
      <TopBar
        isVotingPortal={viewMode === 'voting'}
        hasVerifiedVoter={Boolean(verifiedVoter?.verified && voterToken)}
        onNavigateSection={handleNavigateSection}
        onEnterVotingPortal={handleEnterVotingPortal}
        onReturnMainPortal={handleReturnMainPortal}
      />

      <main className="flex-1 w-full max-w-[1200px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
        {loadError && (
          <div
            role="alert"
            className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
          >
            {loadError}
          </div>
        )}

        {viewMode === 'voting' && verifiedVoter && voterToken ? (
          <VotingPortalPage
            election={portal.election}
            parties={portal.parties}
            voter={verifiedVoter}
            voterToken={voterToken}
            onVoterUpdated={(updated) => setVerifiedVoter(updated)}
            onVoteRecorded={fetchPortal}
            onReturnToMainPortal={handleReturnMainPortal}
          />
        ) : (
          <>
            <HeroSection election={portal.election} onNavigate={handleNavigateSection} />

            <PartiesManifestoSection parties={portal.parties} />

            <RobloxVerificationCard
              voter={verifiedVoter}
              onVerified={handleVoterVerified}
              onEnterVotingPortal={handleEnterVotingPortal}
            />

            <ResultsSection results={portal.results} advertisement={portal.advertisement} />

            <AdminPortalSection
              onPortalUpdated={(updated) => setPortal(updated)}
              onRefreshPortal={fetchPortal}
            />
          </>
        )}
      </main>

      <footer className="mt-16 bg-[#0D1F44] text-white border-t border-white/10">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
          <div>
            <p className="font-display text-lg font-bold text-[#F4C542]">VotePulse</p>
            <p className="text-xs text-slate-300 mt-1">Lembaga Pilihan Raya Malaysia</p>
          </div>
          <div className="flex flex-wrap items-center justify-center sm:justify-end gap-5 text-xs text-slate-300">
            {viewMode === 'voting' && (
              <button
                type="button"
                onClick={handleReturnMainPortal}
                className="text-[#F4C542] hover:underline font-semibold cursor-pointer"
              >
                Portal Utama LPR
              </button>
            )}
            <span>© Lembaga Pilihan Raya Malaysia 2026. All Rights Reserved.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
