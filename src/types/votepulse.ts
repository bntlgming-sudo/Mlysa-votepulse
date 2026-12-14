export type ElectionStatus =
  | 'Upcoming Election'
  | 'Registration Open'
  | 'Voting Scheduled'
  | 'Voting Open'
  | 'Voting Closed'
  | 'Results Announced';

export type ResultsVisibility =
  | 'Not Published'
  | 'Unofficial Results'
  | 'Official Results';

export interface ElectionSettings {
  name: string;
  announcement: string;
  open: string;
  close: string;
  status: ElectionStatus;
}

export interface PoliticalParty {
  id: string;
  name: string;
  short: string;
  president: string;
  manifesto: string;
  logo: string;
  votes?: number;
}

export interface AdvertisementConfig {
  title: string;
  imageUrl: string;
  linkUrl: string;
  enabled: boolean;
}

export interface PublicResultsPayload {
  visibility: ResultsVisibility;
  updatedAt: string | null;
  totalVotes: number;
  tallies: Array<{
    partyId: string;
    name: string;
    short: string;
    votes: number;
    percentage: number;
  }>;
}

export interface PublicPortalData {
  election: ElectionSettings;
  parties: PoliticalParty[];
  advertisement: AdvertisementConfig;
  results: PublicResultsPayload;
  stats: {
    registeredVoters: number;
    verifiedVoters: number;
    votesSubmitted: number;
    partyCount: number;
  };
}

export interface VoterProfile {
  id: string;
  robloxUserId: number;
  username: string;
  displayName: string;
  avatarUrl: string;
  verificationCode: string;
  verified: boolean;
  voted: boolean;
  receiptId: string | null;
  registeredAt: string;
  verifiedAt: string | null;
  votedAt: string | null;
}

export interface DiscordStatus {
  serverId: string;
  channelId: string;
  hasBotToken: boolean;
  hasWebhookUrl: boolean;
  botTokenFromEnv: boolean;
  webhookFromEnv: boolean;
  notifyOnVerification: boolean;
  notifyOnVote: boolean;
  notifyOnResults: boolean;
}

export interface AdminDashboardData {
  overview: {
    registeredVoters: number;
    verifiedVoters: number;
    votesSubmitted: number;
    partyCount: number;
  };
  election: ElectionSettings;
  parties: Array<PoliticalParty & { votes: number }>;
  voters: VoterProfile[];
  advertisement: AdvertisementConfig;
  discord: DiscordStatus;
  results: {
    visibility: ResultsVisibility;
    updatedAt: string | null;
    totalVotes: number;
  };
}
