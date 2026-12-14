import { ArrowLeft, CheckCircle2, Lock, ShieldAlert, UserCheck, Vote } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { ElectionSettings, PoliticalParty, VoterProfile } from '../types/votepulse';

const BALLOT_SPECIMEN_IMG = '/assets/aistudio/Untitled_design_20261212_144624_0000_6eddac4d.png';
const LPR_STAMP_IMG = '/assets/aistudio/1794924535048_52c102df.png';

function formatSerialNumber(robloxUserId: number): string {
  const num = (Math.abs(robloxUserId) % 900000) + 100000;
  return `No. ${String(num).padStart(6, '0')}`;
}

interface RobloxVerificationCardProps {
  voter: VoterProfile | null;
  onVerified: (voter: VoterProfile, token: string) => void;
  onEnterVotingPortal: () => void;
}

export function RobloxVerificationCard({
  voter,
  onVerified,
  onEnterVotingPortal,
}: RobloxVerificationCardProps) {
  const [username, setUsername] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'info' | 'success' | 'error';
    text: string;
  } | null>(null);

  const handleVerifyAndEnter = async (e: FormEvent) => {
    e.preventDefault();
    const clean = username.trim();
    if (!clean) {
      setStatusMessage({ type: 'error', text: 'Please enter your Roblox username.' });
      return;
    }

    setLookupLoading(true);
    setStatusMessage(null);

    try {
      const resp = await fetch('/api/roblox/challenge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: clean }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setStatusMessage({
          type: 'error',
          text: data.error || 'Roblox account not found.',
        });
        return;
      }

      if (data.voter?.verified && data.voterToken) {
        onVerified(data.voter, data.voterToken);
      } else {
        setStatusMessage({
          type: 'error',
          text: 'Could not verify Roblox account.',
        });
      }
    } catch {
      setStatusMessage({
        type: 'error',
        text: 'Network error contacting the Roblox verification service.',
      });
    } finally {
      setLookupLoading(false);
    }
  };

  return (
    <section id="verification" className="mt-12 scroll-mt-24">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#10234B]">
            Roblox Voter Verification
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Enter your Roblox username. If your account exists, you will be brought straight to the
            LPR voting portal.
          </p>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        <form
          onSubmit={handleVerifyAndEnter}
          className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end"
        >
          <div className="md:col-span-8">
            <label
              htmlFor="roblox-username-input"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Roblox Username
            </label>
            <input
              id="roblox-username-input"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter your Roblox username"
              className="w-full px-4 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-[#10234B] focus:outline-none focus:ring-2 focus:ring-[#164E9A]"
            />
          </div>

          <div className="md:col-span-4">
            <button
              type="submit"
              disabled={lookupLoading}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#164E9A] rounded-lg hover:bg-[#123f7d] disabled:opacity-60 transition-colors min-h-[42px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#10234B] cursor-pointer"
            >
              <UserCheck className="w-4 h-4" />
              <span>{lookupLoading ? 'Checking Account...' : 'Verify & Go to Voting Portal'}</span>
            </button>
          </div>
        </form>

        {statusMessage && (
          <div
            role="status"
            className={`mt-5 rounded-lg border px-4 py-3 text-sm flex items-start gap-2.5 ${
              statusMessage.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : statusMessage.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-900'
                : 'bg-slate-50 border-slate-200 text-slate-800'
            }`}
          >
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{statusMessage.text}</span>
          </div>
        )}

        {voter?.verified && (
          <div className="mt-6 pt-6 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              {voter.avatarUrl ? (
                <img
                  src={voter.avatarUrl}
                  alt={`${voter.username} Roblox avatar`}
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-xl border border-slate-200 bg-slate-100 object-cover shrink-0"
                />
              ) : (
                <div className="w-12 h-12 rounded-xl border border-slate-200 bg-[#EAF0FA] flex items-center justify-center font-mono text-sm font-bold text-[#10234B] shrink-0">
                  {voter.username.slice(0, 2).toUpperCase()}
                </div>
              )}

              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#10234B] truncate">
                  {voter.displayName} (@{voter.username})
                </p>
                <p className="text-xs text-slate-500 font-mono tabular-nums truncate">
                  Roblox ID {voter.robloxUserId} · {voter.voted ? 'Ballot Submitted' : 'Verified'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onEnterVotingPortal}
              className="px-4 py-2.5 text-xs font-semibold text-white bg-[#10234B] rounded-lg hover:bg-[#164E9A] transition-colors whitespace-nowrap cursor-pointer"
            >
              Open Voting Portal
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

interface VotingPortalPageProps {
  election: ElectionSettings;
  parties: PoliticalParty[];
  voter: VoterProfile;
  voterToken: string;
  onVoterUpdated: (voter: VoterProfile) => void;
  onVoteRecorded: () => void;
  onReturnToMainPortal: () => void;
}

export function VotingPortalPage({
  election,
  parties,
  voter,
  voterToken,
  onVoterUpdated,
  onVoteRecorded,
  onReturnToMainPortal,
}: VotingPortalPageProps) {
  const [selectedPartyId, setSelectedPartyId] = useState<string>('');
  const [confirmingBallot, setConfirmingBallot] = useState(false);
  const [voteSubmitting, setVoteSubmitting] = useState(false);
  const [voteMessage, setVoteMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [ballotRefFailed, setBallotRefFailed] = useState(false);
  const [stampFailed, setStampFailed] = useState(false);

  const handleSelectCandidate = (partyId: string) => {
    if (voter.voted || voteSubmitting) return;
    setSelectedPartyId(partyId);
    setConfirmingBallot(false);
    setVoteMessage(null);
  };

  const handleRequestBallotConfirm = () => {
    setVoteMessage(null);
    if (!voter.verified || !voterToken) {
      setVoteMessage({ type: 'error', text: 'Voter verification is required.' });
      return;
    }
    if (voter.voted) {
      setVoteMessage({ type: 'error', text: 'Your ballot has already been recorded.' });
      return;
    }
    if (!selectedPartyId) {
      setVoteMessage({
        type: 'error',
        text: 'Please mark X next to one candidate before submitting.',
      });
      return;
    }
    if (election.status !== 'Voting Open') {
      setVoteMessage({
        type: 'error',
        text: `Ballot submission is currently locked (Election status: ${election.status}). An administrator must set status to Voting Open.`,
      });
      return;
    }
    setConfirmingBallot(true);
  };

  const handleSubmitVote = async () => {
    if (!voterToken || !selectedPartyId) return;
    setVoteSubmitting(true);
    setVoteMessage(null);

    try {
      const resp = await fetch('/api/vote', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${voterToken}`,
        },
        body: JSON.stringify({ partyId: selectedPartyId }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setVoteMessage({
          type: 'error',
          text: data.error || 'Could not record ballot.',
        });
        setConfirmingBallot(false);
        return;
      }

      onVoterUpdated(data.voter);
      setConfirmingBallot(false);
      setVoteMessage({
        type: 'success',
        text: `Official ballot recorded. Receipt ID: ${data.receiptId}`,
      });
      onVoteRecorded();
    } catch {
      setVoteMessage({
        type: 'error',
        text: 'Network error submitting your ballot.',
      });
    } finally {
      setVoteSubmitting(false);
    }
  };

  const selectedPartyObj = parties.find((p) => p.id === selectedPartyId);
  const votingOpen = election.status === 'Voting Open';

  return (
    <section id="polling" className="space-y-6">
      {/* Top Link to Main LPR Portal */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onReturnToMainPortal}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-[#10234B] bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Portal Utama LPR</span>
        </button>

        <span className="text-xs font-medium text-slate-600">
          Lembaga Pilihan Raya Malaysia · Portal Undi Rasmi
        </span>
      </div>

      {/* Verified Voter Strip (No Constituency) */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          {voter.avatarUrl ? (
            <img
              src={voter.avatarUrl}
              alt={`${voter.username} Roblox avatar`}
              referrerPolicy="no-referrer"
              className="w-12 h-12 rounded-xl border border-slate-200 bg-slate-100 object-cover shrink-0"
            />
          ) : (
            <div className="w-12 h-12 rounded-xl border border-slate-200 bg-[#EAF0FA] flex items-center justify-center font-mono text-sm font-bold text-[#10234B] shrink-0">
              {voter.username.slice(0, 2).toUpperCase()}
            </div>
          )}

          <div className="min-w-0">
            <p className="text-base font-semibold text-[#10234B] truncate">
              {voter.displayName} (@{voter.username})
            </p>
            <p className="text-xs text-slate-500 font-mono tabular-nums">
              Roblox ID {voter.robloxUserId} · Verified Account
            </p>
          </div>
        </div>

        <div className="text-right">
          <p className="text-xs font-medium text-slate-500">Election Session</p>
          <p className="text-sm font-semibold text-[#10234B]">
            {election.name} ·{' '}
            <span className={votingOpen ? 'text-emerald-700' : 'text-amber-700'}>
              {election.status}
            </span>
          </p>
        </div>
      </div>

      {/* Main Ballot Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-baseline justify-between gap-3 pb-4 border-b border-slate-200">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#10234B]">
              Kertas Undi Rasmi · Digital Polling Room
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Choose only one candidate. Click a candidate row to mark an <strong>X</strong> symbol.
            </p>
          </div>
        </div>

        {!votingOpen && !voter.voted && (
          <div className="rounded-lg bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-900 flex items-start gap-2.5">
            <Lock className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
            <span>
              Voting is currently set to <strong>{election.status}</strong>. You may preview your
              selection on the ballot below; an LPR administrator must set Election Status to{' '}
              <strong>Voting Open</strong> before final submission is accepted.
            </span>
          </div>
        )}

        {/* AUTHENTIC MALAYSIAN KERTAS UNDI (MODELED ON IMAGE 1 WITH IMAGE 2 LPR STAMP) */}
        <div className="relative overflow-hidden rounded-lg border-2 border-[#0E1F44] shadow-sm bg-[#F3DFB8]">
          {!ballotRefFailed && (
            <div className="bg-[#0E1F44] px-4 py-2.5 border-b border-[#1E3A70] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src={BALLOT_SPECIMEN_IMG}
                  alt="Official LPR Ballot Paper Template"
                  referrerPolicy="no-referrer"
                  onError={() => setBallotRefFailed(true)}
                  className="h-10 w-auto rounded border border-white/20 object-cover"
                />
                <div className="text-white">
                  <p className="text-xs font-semibold tracking-wide">
                    KERTAS UNDI PILIHAN RAYA MALAYSIA
                  </p>
                  <p className="text-xs text-slate-300">
                    Choose only one candidate. An X symbol will appear on your chosen candidate.
                  </p>
                </div>
              </div>
              <span className="font-mono text-xs font-semibold text-[#F4C542] tabular-nums">
                {formatSerialNumber(voter.robloxUserId)}
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* Left Cream Stub (Serial + Official LPR Stamp Image 2) */}
            <div className="lg:col-span-4 relative bg-[#F3DFB8] text-[#0E1F44] p-6 flex flex-col justify-between min-h-[260px] border-b-2 lg:border-b-0 lg:border-r-2 border-[#0E1F44]">
              <div className="space-y-4">
                <div className="pt-2">
                  <p className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#17243B] tabular-nums">
                    {formatSerialNumber(voter.robloxUserId)}
                  </p>
                  <p className="text-xs font-medium text-[#3F3626] mt-1">{election.name}</p>
                </div>

                <div className="border-t border-[#0E1F44]/20 pt-3 text-xs text-[#2D2518] space-y-1">
                  <p>
                    <span className="font-semibold">Voter:</span> @{voter.username}
                  </p>
                  <p>
                    <span className="font-semibold">Rule:</span> Choose only one · Mark{' '}
                    <strong>X</strong>
                  </p>
                </div>
              </div>

              {/* Official LPR Stamp (Image 2) */}
              <div className="mt-6 flex items-end justify-between gap-3">
                <div className="relative -ml-6 h-28 flex items-center">
                  {!stampFailed ? (
                    <img
                      src={LPR_STAMP_IMG}
                      alt="Official LPR Pilihan Raya Stamp"
                      referrerPolicy="no-referrer"
                      onError={() => setStampFailed(true)}
                      className="h-28 w-auto object-contain opacity-90 mix-blend-multiply select-none pointer-events-none"
                    />
                  ) : (
                    <div className="ml-6 w-20 h-20 rounded-full border-2 border-[#0E1F44] flex items-center justify-center text-xs font-bold text-[#0E1F44]">
                      LPR
                    </div>
                  )}
                </div>
                <span className="text-[11px] font-mono uppercase tracking-wider text-[#3F3626] text-right">
                  Cop Rasmi LPR
                </span>
              </div>
            </div>

            {/* Right Navy Candidate Grid */}
            <div
              className="lg:col-span-8 bg-[#0E1F44] p-4 sm:p-6 space-y-4"
              role="radiogroup"
              aria-label="Official Ballot Candidates"
            >
              {parties.map((party) => {
                const isSelected = selectedPartyId === party.id;
                return (
                  <button
                    key={party.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    disabled={voter.voted || voteSubmitting}
                    onClick={() => handleSelectCandidate(party.id)}
                    className={`w-full text-left grid grid-cols-12 gap-2.5 items-stretch group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4C542] rounded-sm ${
                      voter.voted ? 'cursor-default opacity-90' : 'cursor-pointer'
                    }`}
                  >
                    {/* Box 1: Candidate / Party Details */}
                    <div
                      className={`col-span-7 px-4 py-4 flex flex-col justify-center transition-colors ${
                        isSelected
                          ? 'bg-[#FFF3D1] ring-2 ring-[#F4C542]'
                          : 'bg-[#F3DFB8] group-hover:bg-[#F9EAC9]'
                      }`}
                    >
                      <span className="block text-sm sm:text-base font-bold text-[#0E1F44] uppercase tracking-tight leading-snug">
                        {party.name}
                      </span>
                      <span className="block text-xs font-medium text-[#3F3626] mt-1">
                        {party.short} · {party.president}
                      </span>
                    </div>

                    {/* Box 2: Party Symbol / Logo */}
                    <div
                      className={`col-span-3 px-2 py-4 flex items-center justify-center transition-colors ${
                        isSelected
                          ? 'bg-[#FFF3D1] ring-2 ring-[#F4C542]'
                          : 'bg-[#F3DFB8] group-hover:bg-[#F9EAC9]'
                      }`}
                    >
                      <div className="w-12 h-12 sm:w-14 sm:h-14 border-2 border-[#0E1F44] bg-white/80 flex items-center justify-center font-mono text-sm font-extrabold text-[#0E1F44]">
                        {party.logo || party.short}
                      </div>
                    </div>

                    {/* Box 3: Voting Box (Outputs X symbol when chosen) */}
                    <div
                      className={`col-span-2 px-2 py-4 flex items-center justify-center transition-colors ${
                        isSelected
                          ? 'bg-[#FFF3D1] ring-2 ring-[#F4C542]'
                          : 'bg-[#F3DFB8] group-hover:bg-[#F9EAC9]'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className="w-10 h-10 sm:w-12 sm:h-12 flex items-center justify-center font-sans text-3xl sm:text-4xl font-black text-[#0E1F44] select-none"
                      >
                        {isSelected ? 'X' : ''}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {voteMessage && (
          <div
            role="status"
            className={`rounded-lg border px-4 py-3 text-sm ${
              voteMessage.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-red-50 border-red-200 text-red-900'
            }`}
          >
            {voteMessage.text}
          </div>
        )}

        {voter.voted ? (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-6 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-base font-semibold text-emerald-950">
                  Official Ballot Recorded
                </h4>
                <p className="text-sm text-emerald-900 mt-1">
                  Thank you, <strong>@{voter.username}</strong>. Your ballot for{' '}
                  <strong>{election.name}</strong> has been stamped and recorded.
                </p>
                <p className="mt-2 font-mono text-xs font-semibold text-emerald-900">
                  Ballot Receipt ID: {voter.receiptId}
                </p>
                <button
                  type="button"
                  onClick={onReturnToMainPortal}
                  className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#10234B] rounded-lg hover:bg-[#164E9A] transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Kembali ke Portal Utama LPR</span>
                </button>
              </div>
            </div>
            {!stampFailed && (
              <img
                src={LPR_STAMP_IMG}
                alt="Official LPR Stamp"
                referrerPolicy="no-referrer"
                className="h-20 w-auto object-contain opacity-85 mix-blend-multiply"
              />
            )}
          </div>
        ) : confirmingBallot && selectedPartyObj ? (
          <div className="rounded-xl bg-[#F6F8FB] border border-[#164E9A]/30 p-5 space-y-4">
            <div>
              <h4 className="text-sm font-semibold text-[#10234B]">
                Confirm Official Ballot Submission
              </h4>
              <p className="text-sm text-slate-700 mt-1">
                You marked <strong>X</strong> for{' '}
                <strong>
                  {selectedPartyObj.name} ({selectedPartyObj.short})
                </strong>
                . Once submitted, this ballot is stamped by LPR and cannot be changed.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleSubmitVote}
                disabled={voteSubmitting}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#10234B] rounded-lg hover:bg-[#164E9A] disabled:opacity-60 transition-colors min-h-[42px] cursor-pointer"
              >
                <Vote className="w-4 h-4" />
                <span>{voteSubmitting ? 'Submitting Ballot...' : 'Confirm Final Vote'}</span>
              </button>
              <button
                type="button"
                onClick={() => setConfirmingBallot(false)}
                disabled={voteSubmitting}
                className="px-4 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors min-h-[42px] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-xs text-slate-600">
              {selectedPartyObj
                ? `Selected candidate: ${selectedPartyObj.name} (${selectedPartyObj.short}) — Marked X`
                : 'Select one candidate row above to place your X mark.'}
            </p>
            <button
              type="button"
              onClick={handleRequestBallotConfirm}
              disabled={!selectedPartyId || voteSubmitting}
              className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#164E9A] rounded-lg hover:bg-[#123f7d] disabled:opacity-50 transition-colors min-h-[44px] cursor-pointer"
            >
              <Vote className="w-4 h-4" />
              <span>Confirm and Submit Vote</span>
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
