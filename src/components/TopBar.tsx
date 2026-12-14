import { Menu, X } from 'lucide-react';
import { useState } from 'react';

interface TopBarProps {
  isVotingPortal: boolean;
  hasVerifiedVoter: boolean;
  onNavigateSection: (sectionId: string) => void;
  onEnterVotingPortal: () => void;
  onReturnMainPortal: () => void;
}

const NAV_LINKS = [
  { id: 'election', label: 'Election' },
  { id: 'parties', label: 'Parties' },
  { id: 'manifesto', label: 'Manifesto' },
  { id: 'results', label: 'Results' },
  { id: 'admin', label: 'Admin' },
];

export function TopBar({
  isVotingPortal,
  hasVerifiedVoter,
  onNavigateSection,
  onEnterVotingPortal,
  onReturnMainPortal,
}: TopBarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLinkClick = (id: string) => {
    setMobileOpen(false);
    onNavigateSection(id);
  };

  const handlePrimaryAction = () => {
    setMobileOpen(false);
    if (isVotingPortal) {
      onReturnMainPortal();
    } else if (hasVerifiedVoter) {
      onEnterVotingPortal();
    } else {
      onNavigateSection('verification');
    }
  };

  const primaryLabel = isVotingPortal
    ? 'Portal Utama LPR'
    : hasVerifiedVoter
    ? 'Portal Undi'
    : 'Voter Verification';

  return (
    <header className="sticky top-0 z-40 bg-[#0D1F44]/95 backdrop-blur-md border-b border-white/10">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <a
          href="#home"
          onClick={(e) => {
            e.preventDefault();
            handleLinkClick('home');
          }}
          className="font-display text-xl font-bold tracking-tight text-[#F4C542] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4C542] rounded-sm"
        >
          VotePulse
        </a>

        {/* Zone 2: 5 concise single-line text navigation links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-200">
          {NAV_LINKS.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              onClick={(e) => {
                e.preventDefault();
                handleLinkClick(item.id);
              }}
              className="hover:text-white transition-colors duration-150 whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-[#F4C542] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4C542] rounded-sm"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handlePrimaryAction}
            className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-xs font-semibold tracking-wide text-[#0D1F44] bg-[#F4C542] rounded-lg hover:bg-[#f7d060] transition-colors duration-150 whitespace-nowrap shrink-0 min-h-[40px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
          >
            {primaryLabel}
          </button>

          <button
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg text-white hover:bg-white/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4C542] cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden bg-[#0D1F44] border-t border-white/10 px-4 py-4 space-y-2">
          {NAV_LINKS.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              onClick={(e) => {
                e.preventDefault();
                handleLinkClick(item.id);
              }}
              className="block px-3 py-2.5 text-sm font-medium text-slate-100 hover:bg-white/10 rounded-lg"
            >
              {item.label}
            </a>
          ))}
          <button
            type="button"
            onClick={handlePrimaryAction}
            className="w-full mt-2 px-4 py-2.5 text-sm font-semibold text-[#0D1F44] bg-[#F4C542] rounded-lg hover:bg-[#f7d060] transition-colors cursor-pointer"
          >
            {primaryLabel}
          </button>
        </div>
      )}
    </header>
  );
}
