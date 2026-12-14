import {
  CheckCircle2,
  KeyRound,
  LogOut,
  Pencil,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type {
  AdminDashboardData,
  ElectionStatus,
  PublicPortalData,
  ResultsVisibility,
  VoterProfile,
} from '../types/votepulse';

type AdminTabId =
  | 'overview'
  | 'electionAdmin'
  | 'partyAdmin'
  | 'voterAdmin'
  | 'advertAdmin'
  | 'discordAdmin'
  | 'resultAdmin';

interface AdminPortalSectionProps {
  onPortalUpdated: (portal: PublicPortalData) => void;
  onRefreshPortal: () => void;
}

const ADMIN_TABS: Array<{ id: AdminTabId; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'electionAdmin', label: 'Election' },
  { id: 'partyAdmin', label: 'Parties' },
  { id: 'voterAdmin', label: 'Voters' },
  { id: 'advertAdmin', label: 'Advertisements' },
  { id: 'discordAdmin', label: 'Discord' },
  { id: 'resultAdmin', label: 'Results' },
];

const ELECTION_STATUSES: ElectionStatus[] = [
  'Upcoming Election',
  'Registration Open',
  'Voting Scheduled',
  'Voting Open',
  'Voting Closed',
  'Results Announced',
];

const RESULTS_VISIBILITIES: ResultsVisibility[] = [
  'Not Published',
  'Unofficial Results',
  'Official Results',
];

export function AdminPortalSection({
  onPortalUpdated,
  onRefreshPortal,
}: AdminPortalSectionProps) {
  // Token kept strictly in React memory (never localStorage/sessionStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [setupRequired, setSetupRequired] = useState(false);
  const [statusLoading, setStatusLoading] = useState(true);

  const [authEmail, setAuthEmail] = useState('ADMIN@LPR');
  const [authPassword, setAuthPassword] = useState('');
  const [authConfirmPassword, setAuthConfirmPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authMessage, setAuthMessage] = useState<{
    type: 'error' | 'success';
    text: string;
  } | null>(null);

  const [activeTab, setActiveTab] = useState<AdminTabId>('overview');
  const [dashboard, setDashboard] = useState<AdminDashboardData | null>(null);
  const [panelFeedback, setPanelFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Election form state
  const [editElectionName, setEditElectionName] = useState('');
  const [editAnnouncement, setEditAnnouncement] = useState('');
  const [editOpen, setEditOpen] = useState('');
  const [editClose, setEditClose] = useState('');
  const [editStatus, setEditStatus] = useState<ElectionStatus>('Voting Scheduled');

  // Party form state
  const [newPartyName, setNewPartyName] = useState('');
  const [newPartyShort, setNewPartyShort] = useState('');
  const [newPartyPresident, setNewPartyPresident] = useState('');
  const [newPartyManifesto, setNewPartyManifesto] = useState('');
  const [editingPartyId, setEditingPartyId] = useState<string | null>(null);
  const [editPartyDraft, setEditPartyDraft] = useState({
    name: '',
    short: '',
    president: '',
    manifesto: '',
  });
  const [confirmDeletePartyId, setConfirmDeletePartyId] = useState<string | null>(null);

  // Voter search state
  const [voterQuery, setVoterQuery] = useState('');
  const [filteredVoters, setFilteredVoters] = useState<VoterProfile[]>([]);

  // Advertisement form state
  const [adTitle, setAdTitle] = useState('');
  const [adImage, setAdImage] = useState('');
  const [adLink, setAdLink] = useState('');
  const [adEnabled, setAdEnabled] = useState(false);

  // Discord form state
  const [botToken, setBotToken] = useState('');
  const [webhookUrl, setWebhookUrl] = useState('');
  const [serverId, setServerId] = useState('');
  const [channelId, setChannelId] = useState('');
  const [notifyOnVerification, setNotifyOnVerification] = useState(true);
  const [notifyOnVote, setNotifyOnVote] = useState(true);
  const [notifyOnResults, setNotifyOnResults] = useState(true);

  // Results state
  const [resultVisibility, setResultVisibility] = useState<ResultsVisibility>('Not Published');

  const syncFormsFromDashboard = (data: AdminDashboardData) => {
    setDashboard(data);
    setEditElectionName(data.election.name);
    setEditAnnouncement(data.election.announcement);
    setEditOpen(data.election.open);
    setEditClose(data.election.close);
    setEditStatus(data.election.status);

    setFilteredVoters(data.voters);

    setAdTitle(data.advertisement.title);
    setAdImage(data.advertisement.imageUrl);
    setAdLink(data.advertisement.linkUrl);
    setAdEnabled(data.advertisement.enabled);

    setServerId(data.discord.serverId);
    setChannelId(data.discord.channelId);
    setNotifyOnVerification(data.discord.notifyOnVerification);
    setNotifyOnVote(data.discord.notifyOnVote);
    setNotifyOnResults(data.discord.notifyOnResults);

    setResultVisibility(data.results.visibility);
  };

  useEffect(() => {
    let active = true;
    fetch('/api/admin/status')
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        setSetupRequired(Boolean(data.setupRequired));
        if (data.expectedEmailHint) {
          setAuthEmail(data.expectedEmailHint);
        }
      })
      .catch(() => {
        if (active) {
          setAuthMessage({
            type: 'error',
            text: 'Could not reach administrator status endpoint.',
          });
        }
      })
      .finally(() => {
        if (active) setStatusLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleClaimAdmin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthMessage(null);
    if (authPassword.length < 8) {
      setAuthMessage({
        type: 'error',
        text: 'Administrator password must be at least 8 characters.',
      });
      return;
    }
    if (authPassword !== authConfirmPassword) {
      setAuthMessage({
        type: 'error',
        text: 'Passwords do not match.',
      });
      return;
    }

    setAuthBusy(true);
    try {
      const resp = await fetch('/api/admin/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: authEmail.trim(), password: authPassword }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setAuthMessage({ type: 'error', text: data.error || 'Setup failed.' });
        return;
      }
      setAdminToken(data.token);
      setSetupRequired(false);
      setAuthPassword('');
      setAuthConfirmPassword('');
      syncFormsFromDashboard(data.dashboard);
    } catch {
      setAuthMessage({ type: 'error', text: 'Network error during administrator setup.' });
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthMessage(null);
    if (!authEmail.trim() || !authPassword) {
      setAuthMessage({ type: 'error', text: 'Enter administrator email and password.' });
      return;
    }

    setAuthBusy(true);
    try {
      const resp = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: authEmail.trim(), password: authPassword }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setAuthMessage({ type: 'error', text: data.error || 'Authentication failed.' });
        return;
      }
      setAdminToken(data.token);
      setAuthPassword('');
      syncFormsFromDashboard(data.dashboard);
    } catch {
      setAuthMessage({ type: 'error', text: 'Network error during login.' });
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = () => {
    setAdminToken(null);
    setDashboard(null);
    setPanelFeedback(null);
  };

  const refreshDashboard = async () => {
    if (!adminToken) return;
    const resp = await fetch('/api/admin/dashboard', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (resp.ok) {
      const data = (await resp.json()) as AdminDashboardData;
      syncFormsFromDashboard(data);
      onRefreshPortal();
    }
  };

  const handleSaveElection = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setPanelFeedback(null);
    try {
      const resp = await fetch('/api/admin/election', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          name: editElectionName,
          announcement: editAnnouncement,
          open: editOpen,
          close: editClose,
          status: editStatus,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setPanelFeedback({ type: 'error', text: data.error || 'Could not update election.' });
        return;
      }
      syncFormsFromDashboard(data.dashboard);
      onPortalUpdated(data.portal);
      setPanelFeedback({ type: 'success', text: 'Election settings saved.' });
    } catch {
      setPanelFeedback({ type: 'error', text: 'Network error saving election settings.' });
    }
  };

  const handleAddParty = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setPanelFeedback(null);
    try {
      const resp = await fetch('/api/admin/parties', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          name: newPartyName,
          short: newPartyShort,
          president: newPartyPresident,
          manifesto: newPartyManifesto,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setPanelFeedback({ type: 'error', text: data.error || 'Could not add political party.' });
        return;
      }
      setNewPartyName('');
      setNewPartyShort('');
      setNewPartyPresident('');
      setNewPartyManifesto('');
      syncFormsFromDashboard(data.dashboard);
      onPortalUpdated(data.portal);
      setPanelFeedback({ type: 'success', text: 'Political party added to ballot.' });
    } catch {
      setPanelFeedback({ type: 'error', text: 'Network error adding political party.' });
    }
  };

  const handleSaveEditParty = async (partyId: string) => {
    if (!adminToken) return;
    setPanelFeedback(null);
    try {
      const resp = await fetch(`/api/admin/parties/${encodeURIComponent(partyId)}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(editPartyDraft),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setPanelFeedback({ type: 'error', text: data.error || 'Failed to update party.' });
        return;
      }
      setEditingPartyId(null);
      syncFormsFromDashboard(data.dashboard);
      onPortalUpdated(data.portal);
      setPanelFeedback({ type: 'success', text: 'Party details updated.' });
    } catch {
      setPanelFeedback({ type: 'error', text: 'Network error updating party.' });
    }
  };

  const handleDeleteParty = async (partyId: string) => {
    if (!adminToken) return;
    setPanelFeedback(null);
    try {
      const resp = await fetch(`/api/admin/parties/${encodeURIComponent(partyId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = await resp.json();
      if (!resp.ok) {
        setPanelFeedback({ type: 'error', text: data.error || 'Could not remove party.' });
        return;
      }
      setConfirmDeletePartyId(null);
      syncFormsFromDashboard(data.dashboard);
      onPortalUpdated(data.portal);
      setPanelFeedback({ type: 'success', text: 'Political party removed.' });
    } catch {
      setPanelFeedback({ type: 'error', text: 'Network error removing party.' });
    }
  };

  const handleSearchVoters = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!adminToken) return;
    setPanelFeedback(null);
    try {
      const resp = await fetch(`/api/admin/voters?q=${encodeURIComponent(voterQuery.trim())}`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = await resp.json();
      if (resp.ok) {
        setFilteredVoters(data.voters);
      }
    } catch {
      setPanelFeedback({ type: 'error', text: 'Failed to search voter registry.' });
    }
  };

  const handleUpdateVoter = async (
    voterId: string,
    patch: { verified?: boolean }
  ) => {
    if (!adminToken) return;
    setPanelFeedback(null);
    try {
      const resp = await fetch(`/api/admin/voters/${encodeURIComponent(voterId)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(patch),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setPanelFeedback({ type: 'error', text: data.error || 'Failed to update voter.' });
        return;
      }
      syncFormsFromDashboard(data.dashboard);
      onRefreshPortal();
      setPanelFeedback({ type: 'success', text: 'Voter registry record updated.' });
    } catch {
      setPanelFeedback({ type: 'error', text: 'Network error updating voter record.' });
    }
  };

  const handleSaveAd = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setPanelFeedback(null);
    try {
      const resp = await fetch('/api/admin/advertisement', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          title: adTitle,
          imageUrl: adImage,
          linkUrl: adLink,
          enabled: adEnabled,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setPanelFeedback({ type: 'error', text: data.error || 'Could not save advertisement.' });
        return;
      }
      syncFormsFromDashboard(data.dashboard);
      onPortalUpdated(data.portal);
      setPanelFeedback({ type: 'success', text: 'Advertisement configuration saved.' });
    } catch {
      setPanelFeedback({ type: 'error', text: 'Network error saving advertisement.' });
    }
  };

  const handleSaveDiscord = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setPanelFeedback(null);
    try {
      const resp = await fetch('/api/admin/discord', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          botToken,
          webhookUrl,
          serverId,
          channelId,
          notifyOnVerification,
          notifyOnVote,
          notifyOnResults,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setPanelFeedback({ type: 'error', text: data.error || 'Could not save Discord settings.' });
        return;
      }
      setBotToken('');
      setWebhookUrl('');
      syncFormsFromDashboard(data.dashboard);
      setPanelFeedback({
        type: 'success',
        text: 'Discord settings saved securely on the backend server.',
      });
    } catch {
      setPanelFeedback({ type: 'error', text: 'Network error saving Discord settings.' });
    }
  };

  const handleTestDiscord = async () => {
    if (!adminToken) return;
    setPanelFeedback(null);
    try {
      const resp = await fetch('/api/admin/discord/test', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = await resp.json();
      if (!resp.ok) {
        setPanelFeedback({
          type: 'error',
          text: data.error || 'Test Discord notification failed.',
        });
        return;
      }
      setPanelFeedback({ type: 'success', text: data.message });
    } catch {
      setPanelFeedback({ type: 'error', text: 'Network error sending test webhook.' });
    }
  };

  const handlePublishResults = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setPanelFeedback(null);
    try {
      const resp = await fetch('/api/admin/results', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ visibility: resultVisibility }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setPanelFeedback({ type: 'error', text: data.error || 'Could not update results status.' });
        return;
      }
      syncFormsFromDashboard(data.dashboard);
      onPortalUpdated(data.portal);
      setPanelFeedback({ type: 'success', text: `Results status updated to ${resultVisibility}.` });
    } catch {
      setPanelFeedback({ type: 'error', text: 'Network error updating results status.' });
    }
  };

  return (
    <section id="admin" className="mt-14 scroll-mt-24">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#10234B]">
            Administrator Portal
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Lembaga Pilihan Raya Malaysia election governance and operational console.
          </p>
        </div>
        {adminToken && (
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={refreshDashboard}
              className="px-3.5 py-2 text-xs font-semibold text-[#10234B] bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Refresh Data
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#B42332] rounded-lg hover:bg-[#991b28] transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Admin Logout</span>
            </button>
          </div>
        )}
      </div>

      {!adminToken ? (
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 max-w-xl">
          {statusLoading ? (
            <p className="text-sm text-slate-600">Checking administrator credential status...</p>
          ) : setupRequired ? (
            <form onSubmit={handleClaimAdmin} className="space-y-4">
              <div className="flex items-start gap-3 pb-3 border-b border-slate-200">
                <KeyRound className="w-5 h-5 text-[#164E9A] shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-base font-semibold text-[#10234B]">
                    Initial Administrator Setup
                  </h3>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    No <code className="font-mono">ADMIN_PASSCODE</code> secret is set yet. Claim
                    your administrator password below to secure this portal (hashed on the backend
                    server).
                  </p>
                </div>
              </div>

              <div>
                <label htmlFor="claim-admin-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Administrator Email
                </label>
                <input
                  id="claim-admin-email"
                  type="text"
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  placeholder="ADMIN@LPR"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E9A]"
                />
              </div>

              <div>
                <label htmlFor="claim-admin-pass" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Choose Administrator Password (min. 8 characters)
                </label>
                <input
                  id="claim-admin-pass"
                  type="password"
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E9A]"
                />
              </div>

              <div>
                <label htmlFor="claim-admin-confirm" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Confirm Password
                </label>
                <input
                  id="claim-admin-confirm"
                  type="password"
                  value={authConfirmPassword}
                  onChange={(e) => setAuthConfirmPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E9A]"
                />
              </div>

              {authMessage && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-900">
                  {authMessage.text}
                </div>
              )}

              <button
                type="submit"
                disabled={authBusy}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-[#164E9A] rounded-lg hover:bg-[#123f7d] disabled:opacity-60 transition-colors min-h-[42px] cursor-pointer"
              >
                {authBusy ? 'Configuring...' : 'Claim Administrator Account'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="flex items-start gap-3 pb-3 border-b border-slate-200">
                <ShieldCheck className="w-5 h-5 text-[#164E9A] shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-base font-semibold text-[#10234B]">Administrator Login</h3>
                  <p className="text-xs text-slate-600 mt-1">
                    Sign in to manage election schedule, political parties, voter verification, and
                    results.
                  </p>
                </div>
              </div>

              <div>
                <label htmlFor="admin-email-input" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Administrator Email
                </label>
                <input
                  id="admin-email-input"
                  type="text"
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  placeholder="ADMIN@LPR"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E9A]"
                />
              </div>

              <div>
                <label htmlFor="admin-pass-input" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Password
                </label>
                <input
                  id="admin-pass-input"
                  type="password"
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E9A]"
                />
              </div>

              {authMessage && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-900">
                  {authMessage.text}
                </div>
              )}

              <button
                type="submit"
                disabled={authBusy}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-[#164E9A] rounded-lg hover:bg-[#123f7d] disabled:opacity-60 transition-colors min-h-[42px] cursor-pointer"
              >
                {authBusy ? 'Authenticating...' : 'Admin Login'}
              </button>
            </form>
          )}
        </div>
      ) : (
        dashboard && (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {/* Admin Sub-Navigation */}
            <div className="border-b border-slate-200 bg-[#F6F8FB] px-4 sm:px-6 py-3 flex flex-wrap gap-2">
              {ADMIN_TABS.map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(tab.id);
                      setPanelFeedback(null);
                    }}
                    className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-[#10234B] text-white'
                        : 'bg-white text-[#10234B] border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="p-6 sm:p-8">
              {panelFeedback && (
                <div
                  role="status"
                  className={`mb-6 rounded-lg border px-4 py-3 text-sm flex items-center gap-2 ${
                    panelFeedback.type === 'success'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-red-50 border-red-200 text-red-900'
                  }`}
                >
                  {panelFeedback.type === 'success' && (
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                  )}
                  <span>{panelFeedback.text}</span>
                </div>
              )}

              {/* TAB 1: OVERVIEW */}
              {activeTab === 'overview' && (
                <div className="space-y-6">
                  <h3 className="text-lg font-semibold text-[#10234B]">Dashboard Overview</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {[
                      { label: 'Registered Voters', value: dashboard.overview.registeredVoters },
                      { label: 'Verified Voters', value: dashboard.overview.verifiedVoters },
                      { label: 'Votes Submitted', value: dashboard.overview.votesSubmitted },
                      { label: 'Registered Parties', value: dashboard.overview.partyCount },
                    ].map((kpi) => (
                      <div
                        key={kpi.label}
                        className="bg-[#F6F8FB] border border-slate-200 rounded-xl p-4"
                      >
                        <p className="text-xs font-medium text-slate-600">{kpi.label}</p>
                        <p className="mt-1 font-mono text-2xl font-semibold text-[#10234B] tabular-nums">
                          {kpi.value}
                        </p>
                      </div>
                    ))}
                  </div>

                  <div>
                    <h4 className="text-sm font-semibold text-[#10234B] mb-3">
                      Internal Ballot Tally ({dashboard.results.visibility})
                    </h4>
                    <div className="overflow-x-auto border border-slate-200 rounded-xl">
                      <table className="w-full border-collapse text-sm">
                        <thead>
                          <tr className="bg-[#F6F8FB] border-b border-slate-200 text-slate-700">
                            <th className="py-3 px-4 text-left font-semibold">Party</th>
                            <th className="py-3 px-4 text-left font-semibold">Code</th>
                            <th className="py-3 px-4 text-left font-semibold">President</th>
                            <th className="py-3 px-4 text-right font-semibold">Votes</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {dashboard.parties.map((party) => (
                            <tr key={party.id}>
                              <td className="py-3 px-4 font-medium text-[#10234B]">{party.name}</td>
                              <td className="py-3 px-4 font-mono text-xs text-slate-600">
                                {party.short}
                              </td>
                              <td className="py-3 px-4 text-slate-600">{party.president}</td>
                              <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-[#10234B]">
                                {party.votes}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: ELECTION MANAGEMENT */}
              {activeTab === 'electionAdmin' && (
                <form onSubmit={handleSaveElection} className="space-y-4 max-w-2xl">
                  <h3 className="text-lg font-semibold text-[#10234B]">Election Management</h3>
                  <div>
                    <label htmlFor="edit-election-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Election Name
                    </label>
                    <input
                      id="edit-election-name"
                      type="text"
                      value={editElectionName}
                      onChange={(e) => setEditElectionName(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E9A]"
                    />
                  </div>
                  <div>
                    <label htmlFor="edit-announcement" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Election Announcement
                    </label>
                    <textarea
                      id="edit-announcement"
                      rows={3}
                      value={editAnnouncement}
                      onChange={(e) => setEditAnnouncement(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E9A]"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="edit-open" className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Voting Opening Date
                      </label>
                      <input
                        id="edit-open"
                        type="datetime-local"
                        value={editOpen}
                        onChange={(e) => setEditOpen(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E9A]"
                      />
                    </div>
                    <div>
                      <label htmlFor="edit-close" className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Voting Closing Date
                      </label>
                      <input
                        id="edit-close"
                        type="datetime-local"
                        value={editClose}
                        onChange={(e) => setEditClose(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E9A]"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="edit-status" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Election Status
                    </label>
                    <select
                      id="edit-status"
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value as ElectionStatus)}
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#164E9A]"
                    >
                      {ELECTION_STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="submit"
                    className="px-5 py-2.5 text-sm font-semibold text-white bg-[#164E9A] rounded-lg hover:bg-[#123f7d] transition-colors cursor-pointer"
                  >
                    Save Election Settings
                  </button>
                </form>
              )}

              {/* TAB 3: PARTY MANAGEMENT */}
              {activeTab === 'partyAdmin' && (
                <div className="space-y-8">
                  <form onSubmit={handleAddParty} className="space-y-4 max-w-2xl">
                    <h3 className="text-lg font-semibold text-[#10234B]">
                      Political Party Management
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="sm:col-span-2">
                        <label htmlFor="new-party-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                          Party Full Name
                        </label>
                        <input
                          id="new-party-name"
                          type="text"
                          value={newPartyName}
                          onChange={(e) => setNewPartyName(e.target.value)}
                          placeholder="Parti Kemajuan Nasional"
                          className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E9A]"
                        />
                      </div>
                      <div>
                        <label htmlFor="new-party-short" className="block text-xs font-semibold text-slate-700 mb-1.5">
                          Abbreviation
                        </label>
                        <input
                          id="new-party-short"
                          type="text"
                          value={newPartyShort}
                          onChange={(e) => setNewPartyShort(e.target.value)}
                          placeholder="PKN"
                          className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E9A]"
                        />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="new-party-president" className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Party President
                      </label>
                      <input
                        id="new-party-president"
                        type="text"
                        value={newPartyPresident}
                        onChange={(e) => setNewPartyPresident(e.target.value)}
                        placeholder="President Name"
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E9A]"
                      />
                    </div>
                    <div>
                      <label htmlFor="new-party-manifesto" className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Party Description / Manifesto
                      </label>
                      <textarea
                        id="new-party-manifesto"
                        rows={3}
                        value={newPartyManifesto}
                        onChange={(e) => setNewPartyManifesto(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E9A]"
                      />
                    </div>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#164E9A] rounded-lg hover:bg-[#123f7d] transition-colors cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add Political Party</span>
                    </button>
                  </form>

                  <div className="pt-6 border-t border-slate-200 space-y-3">
                    <h4 className="text-sm font-semibold text-[#10234B]">
                      Existing Ballot Parties ({dashboard.parties.length})
                    </h4>
                    <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl">
                      {dashboard.parties.map((party) => (
                        <div key={party.id} className="p-4">
                          {editingPartyId === party.id ? (
                            <div className="space-y-3">
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <input
                                  type="text"
                                  value={editPartyDraft.name}
                                  onChange={(e) =>
                                    setEditPartyDraft((d) => ({ ...d, name: e.target.value }))
                                  }
                                  className="sm:col-span-2 px-3 py-2 text-sm border border-slate-300 rounded-lg"
                                  placeholder="Party Name"
                                />
                                <input
                                  type="text"
                                  value={editPartyDraft.short}
                                  onChange={(e) =>
                                    setEditPartyDraft((d) => ({ ...d, short: e.target.value }))
                                  }
                                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                                  placeholder="Code"
                                />
                              </div>
                              <input
                                type="text"
                                value={editPartyDraft.president}
                                onChange={(e) =>
                                  setEditPartyDraft((d) => ({ ...d, president: e.target.value }))
                                }
                                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                                placeholder="President"
                              />
                              <textarea
                                rows={2}
                                value={editPartyDraft.manifesto}
                                onChange={(e) =>
                                  setEditPartyDraft((d) => ({ ...d, manifesto: e.target.value }))
                                }
                                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                              />
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleSaveEditParty(party.id)}
                                  className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#10234B] rounded-lg cursor-pointer"
                                >
                                  Save Changes
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingPartyId(null)}
                                  className="px-3.5 py-1.5 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex flex-wrap items-center justify-between gap-4">
                              <div>
                                <p className="text-sm font-semibold text-[#10234B]">
                                  <span className="font-mono text-[#164E9A] mr-2">
                                    {party.short}
                                  </span>
                                  {party.name}
                                </p>
                                <p className="text-xs text-slate-600 mt-0.5">
                                  President: {party.president} · Votes: {party.votes}
                                </p>
                              </div>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingPartyId(party.id);
                                    setEditPartyDraft({
                                      name: party.name,
                                      short: party.short,
                                      president: party.president,
                                      manifesto: party.manifesto,
                                    });
                                  }}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#10234B] border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                  <span>Edit</span>
                                </button>
                                {confirmDeletePartyId === party.id ? (
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteParty(party.id)}
                                      className="px-3 py-1.5 text-xs font-semibold text-white bg-[#B42332] rounded-lg cursor-pointer"
                                    >
                                      Confirm Remove
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeletePartyId(null)}
                                      className="px-2.5 py-1.5 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg cursor-pointer"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeletePartyId(party.id)}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#B42332] border border-red-200 rounded-lg hover:bg-red-50 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span>Remove</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 4: VOTER MANAGEMENT */}
              {activeTab === 'voterAdmin' && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                      <h3 className="text-lg font-semibold text-[#10234B]">Voter Management</h3>
                      <p className="text-xs text-slate-600 mt-1">
                        Search registered Roblox accounts or manage verification status.
                      </p>
                    </div>
                    <form onSubmit={handleSearchVoters} className="flex items-center gap-2 w-full sm:w-auto">
                      <input
                        type="text"
                        value={voterQuery}
                        onChange={(e) => setVoterQuery(e.target.value)}
                        placeholder="Search Roblox username..."
                        className="w-full sm:w-64 px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E9A]"
                      />
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#164E9A] rounded-lg hover:bg-[#123f7d] cursor-pointer"
                      >
                        <Search className="w-3.5 h-3.5" />
                        <span>Search</span>
                      </button>
                    </form>
                  </div>

                  {filteredVoters.length === 0 ? (
                    <div className="border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-600">
                      No voters matched your query yet. Voters appear here once they verify their
                      Roblox username.
                    </div>
                  ) : (
                    <div className="overflow-x-auto border border-slate-200 rounded-xl">
                      <table className="w-full border-collapse text-sm">
                        <thead>
                          <tr className="bg-[#F6F8FB] border-b border-slate-200 text-slate-700">
                            <th className="py-3 px-4 text-left font-semibold">Roblox User</th>
                            <th className="py-3 px-4 text-left font-semibold">Verification</th>
                            <th className="py-3 px-4 text-left font-semibold">Ballot</th>
                            <th className="py-3 px-4 text-right font-semibold">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {filteredVoters.map((v) => (
                            <tr key={v.id}>
                              <td className="py-3 px-4">
                                <div className="font-semibold text-[#10234B]">@{v.username}</div>
                                <div className="font-mono text-xs text-slate-500 tabular-nums">
                                  ID {v.robloxUserId}
                                </div>
                              </td>
                              <td className="py-3 px-4 text-xs font-semibold">
                                <span
                                  className={v.verified ? 'text-emerald-700' : 'text-amber-700'}
                                >
                                  {v.verified ? 'Verified' : 'Pending'}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-xs font-mono">
                                {v.voted ? `Voted (${v.receiptId})` : 'Not Voted'}
                              </td>
                              <td className="py-3 px-4 text-right">
                                <button
                                  type="button"
                                  onClick={() => handleUpdateVoter(v.id, { verified: !v.verified })}
                                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
                                    v.verified
                                      ? 'text-slate-700 border border-slate-300 hover:bg-slate-50'
                                      : 'text-white bg-emerald-700 hover:bg-emerald-800'
                                  }`}
                                >
                                  {v.verified ? 'Revoke' : 'Approve Voter'}
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 5: ADVERTISEMENT MANAGEMENT */}
              {activeTab === 'advertAdmin' && (
                <form onSubmit={handleSaveAd} className="space-y-4 max-w-2xl">
                  <h3 className="text-lg font-semibold text-[#10234B]">
                    Advertisement Management
                  </h3>
                  <div>
                    <label htmlFor="ad-title" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Advertisement Title
                    </label>
                    <input
                      id="ad-title"
                      type="text"
                      value={adTitle}
                      onChange={(e) => setAdTitle(e.target.value)}
                      placeholder="National Civic Registration Week"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E9A]"
                    />
                  </div>
                  <div>
                    <label htmlFor="ad-image" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Advertisement Image URL (https://)
                    </label>
                    <input
                      id="ad-image"
                      type="url"
                      value={adImage}
                      onChange={(e) => setAdImage(e.target.value)}
                      placeholder="https://example.com/banner.jpg"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E9A]"
                    />
                  </div>
                  <div>
                    <label htmlFor="ad-link" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Advertisement Link (https://)
                    </label>
                    <input
                      id="ad-link"
                      type="url"
                      value={adLink}
                      onChange={(e) => setAdLink(e.target.value)}
                      placeholder="https://example.com"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E9A]"
                    />
                  </div>
                  <label className="flex items-center gap-2.5 text-sm font-medium text-[#10234B] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={adEnabled}
                      onChange={(e) => setAdEnabled(e.target.checked)}
                      className="w-4 h-4 accent-[#164E9A]"
                    />
                    <span>Display civic advertisement on public portal</span>
                  </label>
                  <button
                    type="submit"
                    className="px-5 py-2.5 text-sm font-semibold text-white bg-[#164E9A] rounded-lg hover:bg-[#123f7d] transition-colors cursor-pointer"
                  >
                    Save Advertisement
                  </button>
                </form>
              )}

              {/* TAB 6: DISCORD INTEGRATION */}
              {activeTab === 'discordAdmin' && (
                <form onSubmit={handleSaveDiscord} className="space-y-4 max-w-2xl">
                  <div>
                    <h3 className="text-lg font-semibold text-[#10234B]">
                      Discord Integration Settings
                    </h3>
                    <p className="text-xs text-slate-600 mt-1">
                      Credentials are stored exclusively on the backend server and never returned to
                      browsers.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#F6F8FB] border border-slate-200 rounded-xl p-4 text-xs">
                    <div>
                      <span className="text-slate-500">Bot Token: </span>
                      <span className="font-semibold text-[#10234B]">
                        {dashboard.discord.hasBotToken
                          ? dashboard.discord.botTokenFromEnv
                            ? 'Configured via Server Env'
                            : 'Configured on Server'
                          : 'Not Configured'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500">Webhook URL: </span>
                      <span className="font-semibold text-[#10234B]">
                        {dashboard.discord.hasWebhookUrl
                          ? dashboard.discord.webhookFromEnv
                            ? 'Configured via Server Env'
                            : 'Configured on Server'
                          : 'Not Configured'}
                      </span>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="discord-bot-token" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Discord Bot Token (leave blank to keep existing)
                    </label>
                    <input
                      id="discord-bot-token"
                      type="password"
                      value={botToken}
                      onChange={(e) => setBotToken(e.target.value)}
                      placeholder="Enter new bot token if updating"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E9A]"
                    />
                  </div>
                  <div>
                    <label htmlFor="discord-webhook" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Discord Webhook URL (leave blank to keep existing)
                    </label>
                    <input
                      id="discord-webhook"
                      type="password"
                      value={webhookUrl}
                      onChange={(e) => setWebhookUrl(e.target.value)}
                      placeholder="https://discord.com/api/webhooks/..."
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E9A]"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="discord-server-id" className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Discord Server ID
                      </label>
                      <input
                        id="discord-server-id"
                        type="text"
                        value={serverId}
                        onChange={(e) => setServerId(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E9A]"
                      />
                    </div>
                    <div>
                      <label htmlFor="discord-channel-id" className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Discord Channel ID
                      </label>
                      <input
                        id="discord-channel-id"
                        type="text"
                        value={channelId}
                        onChange={(e) => setChannelId(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E9A]"
                      />
                    </div>
                  </div>

                  <div className="space-y-2 pt-1">
                    <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={notifyOnVerification}
                        onChange={(e) => setNotifyOnVerification(e.target.checked)}
                        className="w-4 h-4 accent-[#164E9A]"
                      />
                      <span>Send webhook notification when a voter is verified</span>
                    </label>
                    <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={notifyOnVote}
                        onChange={(e) => setNotifyOnVote(e.target.checked)}
                        className="w-4 h-4 accent-[#164E9A]"
                      />
                      <span>Send confidential receipt notification when a ballot is submitted</span>
                    </label>
                    <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={notifyOnResults}
                        onChange={(e) => setNotifyOnResults(e.target.checked)}
                        className="w-4 h-4 accent-[#164E9A]"
                      />
                      <span>Send summary announcement when results are published</span>
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <button
                      type="submit"
                      className="px-5 py-2.5 text-sm font-semibold text-white bg-[#164E9A] rounded-lg hover:bg-[#123f7d] transition-colors cursor-pointer"
                    >
                      Save Discord Configuration
                    </button>
                    <button
                      type="button"
                      onClick={handleTestDiscord}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#10234B] bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <Send className="w-4 h-4" />
                      <span>Send Test Webhook</span>
                    </button>
                  </div>
                </form>
              )}

              {/* TAB 7: RESULTS MANAGEMENT */}
              {activeTab === 'resultAdmin' && (
                <form onSubmit={handlePublishResults} className="space-y-4 max-w-xl">
                  <h3 className="text-lg font-semibold text-[#10234B]">
                    Election Results Management
                  </h3>
                  <p className="text-xs text-slate-600">
                    Control whether live tallies are hidden or published to the public portal.
                  </p>
                  <div>
                    <label htmlFor="result-visibility" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Results Publication Status
                    </label>
                    <select
                      id="result-visibility"
                      value={resultVisibility}
                      onChange={(e) => setResultVisibility(e.target.value as ResultsVisibility)}
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#164E9A]"
                    >
                      {RESULTS_VISIBILITIES.map((mode) => (
                        <option key={mode} value={mode}>
                          {mode}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="submit"
                    className="px-5 py-2.5 text-sm font-semibold text-white bg-[#164E9A] rounded-lg hover:bg-[#123f7d] transition-colors cursor-pointer"
                  >
                    Update Results Visibility
                  </button>
                </form>
              )}
            </div>
          </div>
        )
      )}
    </section>
  );
}
