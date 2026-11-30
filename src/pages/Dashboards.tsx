import { FormEvent, useEffect, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Download,
  LogOut,
  MapPin,
  Plus,
  RefreshCw,
  Star,
} from 'lucide-react';
import { apiFetch, downloadDonationReceiptPdf, formatDate, formatInr, readFileAsDataUrl } from '../lib/api';
import {
  AppRoute,
  Campaign,
  DonationRecord,
  OrganizationSummary,
  Review,
  User,
  VolunteerApplication,
  VolunteerOpportunity,
} from '../types/givehope';
import { ResilientImage } from '../components/ResilientImage';
import { DonorImpactVisuals } from '../components/DonorImpactVisuals';

// -----------------------------------------------------------------------------
// DONOR DASHBOARD
// -----------------------------------------------------------------------------
interface DonorDashboardData {
  profile: User;
  stats: { totalDonated: number; organizationsSupported: number; successfulCount: number };
  donations: DonationRecord[];
  savedOrganizations: OrganizationSummary[];
  activeCampaigns: Campaign[];
  myReviews: Review[];
}

export function DonorDashboard({
  onUserUpdated,
  onNavigate,
}: {
  onUserUpdated: (u: User) => void;
  onNavigate: (r: AppRoute) => void;
}) {
  const [data, setData] = useState<DonorDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'overview' | 'history' | 'saved' | 'reviews' | 'settings'>('overview');

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [location, setLocation] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');

  const loadData = () => {
    setLoading(true);
    apiFetch<DonorDashboardData>('/api/donor/dashboard')
      .then((res) => {
        setData(res);
        setFullName(res.profile.full_name);
        setPhone(res.profile.phone);
        setLocation(res.profile.location);
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg('');
    try {
      const res = await apiFetch<{ user: User }>('/api/auth/me', {
        method: 'PATCH',
        body: JSON.stringify({ fullName, phone, location }),
      });
      onUserUpdated(res.user);
      setProfileMsg('Profile settings saved.');
      loadData();
    } catch (err) {
      setProfileMsg((err as Error).message);
    } finally {
      setSavingProfile(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12 space-y-6">
        <div className="h-28 rounded-2xl bg-white/10 animate-pulse" />
        <div className="h-72 rounded-2xl bg-white/10 animate-pulse" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12">
        <div className="glass-card rounded-2xl p-6 text-red-300 font-medium">{error || 'Unable to load dashboard.'}</div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="glass-card rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#16A9E0]">Donor Dashboard</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white mt-0.5">
            Welcome back, {data.profile.full_name}
          </h1>
          <p className="text-sm text-[#D4DCE2] mt-1">
            {data.profile.email} · {data.profile.location || 'Location not set'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate({ page: 'donate' })}
          className="px-5 py-2.5 text-sm font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl whitespace-nowrap shrink-0 shadow-sm transition-colors"
        >
          Make a New Donation
        </button>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="glass-card p-5 rounded-2xl">
          <p className="text-xs font-medium text-[#D4DCE2]">Total Verified Donations</p>
          <p className="mt-2 font-display text-3xl font-bold text-[#16A9E0] tabular-nums">
            {formatInr(data.stats.totalDonated)}
          </p>
          <p className="mt-1 text-xs text-[#D4DCE2]/75 tabular-nums">{data.stats.successfulCount} successful transactions</p>
        </div>
        <div className="glass-card p-5 rounded-2xl">
          <p className="text-xs font-medium text-[#D4DCE2]">Organizations Supported</p>
          <p className="mt-2 font-display text-3xl font-bold text-white tabular-nums">
            {data.stats.organizationsSupported}
          </p>
          <p className="mt-1 text-xs text-[#D4DCE2]/75">Verified charitable partners</p>
        </div>
        <div className="glass-card p-5 rounded-2xl">
          <p className="text-xs font-medium text-[#D4DCE2]">Saved Organizations</p>
          <p className="mt-2 font-display text-3xl font-bold text-amber-400 tabular-nums">
            {data.savedOrganizations.length}
          </p>
          <p className="mt-1 text-xs text-[#D4DCE2]/75">Bookmarked for quick giving</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-white/15 pb-3">
        {[
          { id: 'overview', label: 'Overview & Active Campaigns' },
          { id: 'history', label: 'Donation History' },
          { id: 'saved', label: 'Saved Organizations' },
          { id: 'reviews', label: 'My Reviews' },
          { id: 'settings', label: 'Profile Settings' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as typeof tab)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap ${
              tab === t.id
                ? 'bg-[#16A9E0] text-white shadow-sm'
                : 'bg-white/10 text-[#D4DCE2] hover:bg-white/20 hover:text-white border border-white/15'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="space-y-8">
          <DonorImpactVisuals donations={data.donations} onNavigate={onNavigate} />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7 space-y-4">
              <h2 className="font-display text-lg font-bold text-white">Recent Donations</h2>
              {data.donations.length === 0 ? (
                <div className="p-8 rounded-2xl glass-card text-center text-sm text-[#D4DCE2]">
                  You haven&apos;t made any donations yet. Explore verified organizations to start making an impact.
                </div>
              ) : (
                <div className="space-y-3">
                  {data.donations.slice(0, 4).map((d) => (
                    <div key={d.id} className="p-4 rounded-2xl glass-card flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <p className="font-display font-semibold text-white">{d.organization_name}</p>
                        <p className="text-xs text-[#D4DCE2] mt-0.5">
                          {d.campaign_title || 'General Fund'} · {formatDate(d.created_at)} · {d.payment_status}
                        </p>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <span className="font-display font-bold text-white tabular-nums">{formatInr(d.amount)}</span>
                        {d.payment_status === 'Successful' && (
                          <>
                            <button
                              type="button"
                              onClick={() => downloadDonationReceiptPdf(d.id, d.receipt_number)}
                              className="px-2.5 py-1.5 text-xs font-semibold text-white bg-white/10 border border-white/20 rounded-lg hover:bg-white/20 inline-flex items-center gap-1"
                            >
                              <Download className="w-3.5 h-3.5" aria-hidden="true" />
                              Receipt
                            </button>
                            <button
                              type="button"
                              onClick={() => onNavigate({ page: 'donate', orgId: d.organization_id })}
                              className="px-2.5 py-1.5 text-xs font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-lg"
                            >
                              Donate Again
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-5 space-y-4">
              <h2 className="font-display text-lg font-bold text-white">Active Campaigns</h2>
              <div className="space-y-3">
                {data.activeCampaigns.slice(0, 3).map((camp) => {
                  const pct = Math.min(100, Math.round((camp.amount_raised / Math.max(1, camp.target_amount)) * 100));
                  return (
                    <div key={camp.id} className="p-4 rounded-2xl glass-card">
                      <p className="text-xs font-semibold text-[#16A9E0]">{camp.organization_name}</p>
                      <h3 className="font-display text-sm font-bold text-white mt-0.5">{camp.title}</h3>
                      <div className="mt-2.5 flex justify-between text-xs text-[#D4DCE2] tabular-nums">
                        <span>{formatInr(camp.amount_raised)} raised</span>
                        <span>{pct}% of {formatInr(camp.target_amount)}</span>
                      </div>
                      <div className="mt-1 h-1.5 bg-white/15 rounded-full overflow-hidden">
                        <div className="h-full bg-[#16A9E0]" style={{ width: `${pct}%` }} />
                      </div>
                      <div className="mt-3 flex justify-end">
                        <button
                          type="button"
                          onClick={() => onNavigate({ page: 'donate', orgId: camp.organization_id, campaignId: camp.id })}
                          className="text-xs font-semibold text-[#16A9E0] hover:underline"
                        >
                          Support Campaign →
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'history' && (
        <div className="glass-card rounded-2xl overflow-x-auto">
          {data.donations.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#D4DCE2]">No donations recorded yet.</div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="bg-white/5 border-b border-white/15 text-xs text-[#D4DCE2]">
                <tr>
                  <th className="py-3 px-4 font-semibold">Date</th>
                  <th className="py-3 px-4 font-semibold">Organization / Campaign</th>
                  <th className="py-3 px-4 font-semibold">Amount</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold">Transaction Ref</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {data.donations.map((d) => (
                  <tr key={d.id} className="hover:bg-white/5">
                    <td className="py-3 px-4 text-xs text-[#D4DCE2] tabular-nums">{formatDate(d.created_at)}</td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-white">{d.organization_name}</p>
                      <p className="text-xs text-[#D4DCE2]/75">{d.campaign_title || 'General Fund'}</p>
                    </td>
                    <td className="py-3 px-4 font-semibold text-white tabular-nums">{formatInr(d.amount)}</td>
                    <td className="py-3 px-4 text-xs font-medium">
                      <span
                        className={
                          d.payment_status === 'Successful'
                            ? 'text-emerald-300'
                            : d.payment_status === 'Failed'
                            ? 'text-red-300'
                            : 'text-amber-300'
                        }
                      >
                        {d.payment_status}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-[#D4DCE2]">
                      {d.transaction_ref || d.receipt_number || 'Pending'}
                    </td>
                    <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                      {d.payment_status === 'Successful' && (
                        <button
                          type="button"
                          onClick={() => downloadDonationReceiptPdf(d.id, d.receipt_number)}
                          className="px-2.5 py-1 text-xs font-semibold text-white bg-white/10 border border-white/20 rounded-lg hover:bg-white/20"
                        >
                          PDF Receipt
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onNavigate({ page: 'donate', orgId: d.organization_id })}
                        className="px-2.5 py-1 text-xs font-semibold text-[#16A9E0] border border-[#16A9E0]/40 rounded-lg hover:bg-[#16A9E0]/15"
                      >
                        Donate Again
                      </button>
                      {d.payment_status === 'Successful' && (
                        <button
                          type="button"
                          onClick={() => onNavigate({ page: 'org-detail', orgId: d.organization_id })}
                          className="px-2.5 py-1 text-xs font-semibold text-amber-200 border border-amber-400/40 bg-amber-500/20 rounded-lg hover:bg-amber-500/30"
                        >
                          Write Review
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === 'saved' && (
        <div>
          {data.savedOrganizations.length === 0 ? (
            <div className="p-10 rounded-2xl glass-card text-center text-sm text-[#D4DCE2]">
              You have no saved organizations yet. Open any organization detail page and click Save.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {data.savedOrganizations.map((org) => (
                <div key={org.id} className="glass-card rounded-2xl p-5 flex flex-col">
                  <h3 className="font-display font-bold text-white">{org.name}</h3>
                  <p className="text-xs font-semibold text-[#16A9E0] mt-0.5">
                    {org.city}, {org.state} · {org.category}
                  </p>
                  <p className="text-sm text-[#D4DCE2] mt-2 line-clamp-3 flex-1">{org.description}</p>
                  <div className="mt-4 flex gap-2">
                    <button
                      type="button"
                      onClick={() => onNavigate({ page: 'org-detail', orgId: org.id })}
                      className="flex-1 py-2 text-xs font-semibold text-white bg-white/10 border border-white/20 hover:bg-white/20 rounded-xl"
                    >
                      Details
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate({ page: 'donate', orgId: org.id })}
                      className="flex-1 py-2 text-xs font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl"
                    >
                      Donate
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'reviews' && (
        <div className="space-y-4">
          {data.myReviews.length === 0 ? (
            <div className="p-10 rounded-2xl glass-card text-center text-sm text-[#D4DCE2]">
              You haven&apos;t submitted any organization reviews yet. Visit an organization you donated to and share your experience.
            </div>
          ) : (
            data.myReviews.map((rev) => (
              <div key={rev.id} className="glass-card rounded-2xl p-5">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-display font-bold text-white">{rev.organization_name}</p>
                  <span
                    className={`text-xs font-semibold ${
                      rev.status === 'Approved'
                        ? 'text-emerald-300'
                        : rev.status === 'Rejected'
                        ? 'text-red-300'
                        : 'text-amber-300'
                    }`}
                  >
                    Moderation: {rev.status}
                  </span>
                </div>
                <div className="flex items-center gap-1 mt-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star
                      key={n}
                      className={`w-3.5 h-3.5 ${n <= rev.rating ? 'text-amber-400 fill-amber-400' : 'text-white/25'}`}
                    />
                  ))}
                </div>
                <p className="mt-2 font-semibold text-sm text-white">{rev.title}</p>
                <p className="mt-1 text-sm text-[#D4DCE2]">{rev.comment}</p>
                {rev.admin_note && <p className="mt-2 text-xs text-[#D4DCE2]/75">Admin note: {rev.admin_note}</p>}
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'settings' && (
        <form onSubmit={handleSaveProfile} className="glass-card rounded-2xl p-6 max-w-lg space-y-4">
          <h2 className="font-display text-lg font-bold text-white">Profile Settings</h2>
          <div>
            <label className="block text-xs font-semibold text-[#D4DCE2] mb-1">Full Name</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-white/20 rounded-xl bg-[#101820]/80 text-white focus:outline-none focus:ring-2 focus:ring-[#16A9E0]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#D4DCE2] mb-1">Phone Number</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-white/20 rounded-xl bg-[#101820]/80 text-white focus:outline-none focus:ring-2 focus:ring-[#16A9E0]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#D4DCE2] mb-1">Location</label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-white/20 rounded-xl bg-[#101820]/80 text-white focus:outline-none focus:ring-2 focus:ring-[#16A9E0]"
            />
          </div>
          {profileMsg && <p className="text-xs text-[#16A9E0] font-semibold">{profileMsg}</p>}
          <button
            type="submit"
            disabled={savingProfile}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl"
          >
            {savingProfile ? 'Saving...' : 'Save Profile'}
          </button>
        </form>
      )}
    </div>
  );
}

// -----------------------------------------------------------------------------
// VOLUNTEER DASHBOARD
// -----------------------------------------------------------------------------
interface VolunteerDashboardData {
  profile: User;
  opportunities: VolunteerOpportunity[];
  applications: VolunteerApplication[];
}

export function VolunteerDashboard({
  onUserUpdated,
  onNavigate,
}: {
  onUserUpdated: (u: User) => void;
  onNavigate: (r: AppRoute) => void;
}) {
  const [data, setData] = useState<VolunteerDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'opportunities' | 'applications' | 'completed' | 'profile'>('opportunities');
  const [applyingOpp, setApplyingOpp] = useState<VolunteerOpportunity | null>(null);
  const [motivation, setMotivation] = useState('');
  const [actionMsg, setActionMsg] = useState('');

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [location, setLocation] = useState('');
  const [skills, setSkills] = useState('');
  const [availability, setAvailability] = useState('');

  const loadData = () => {
    setLoading(true);
    apiFetch<VolunteerDashboardData>('/api/volunteer/dashboard')
      .then((res) => {
        setData(res);
        setFullName(res.profile.full_name);
        setPhone(res.profile.phone);
        setLocation(res.profile.location);
        setSkills(res.profile.skills);
        setAvailability(res.profile.availability);
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleApply = async (e: FormEvent) => {
    e.preventDefault();
    if (!applyingOpp) return;
    try {
      const res = await apiFetch<{ message: string }>('/api/volunteer/apply', {
        method: 'POST',
        body: JSON.stringify({
          opportunityId: applyingOpp.id,
          motivation,
          availability,
        }),
      });
      setActionMsg(res.message);
      setApplyingOpp(null);
      setMotivation('');
      loadData();
    } catch (err) {
      setActionMsg((err as Error).message);
    }
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ user: User }>('/api/auth/me', {
        method: 'PATCH',
        body: JSON.stringify({ fullName, phone, location, skills, availability }),
      });
      onUserUpdated(res.user);
      setActionMsg('Volunteer profile & availability updated.');
      loadData();
    } catch (err) {
      setActionMsg((err as Error).message);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12">
        <div className="h-64 rounded-2xl bg-white/10 animate-pulse" />
      </div>
    );
  }
  if (error || !data) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12">
        <div className="glass-card rounded-2xl p-6 text-red-300 font-medium">{error || 'Unable to load volunteer dashboard.'}</div>
      </div>
    );
  }

  const completedApps = data.applications.filter((a) => a.status === 'Completed');

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="glass-card rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#16A9E0]">Volunteer Dashboard</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white mt-0.5">
            Hello, {data.profile.full_name}
          </h1>
          <p className="text-sm text-[#D4DCE2] mt-1">
            Skills: {data.profile.skills || 'Not specified'} · Availability: {data.profile.availability || 'Flexible'}
          </p>
        </div>
        <div className="flex gap-4 text-center">
          <div className="px-4 py-2 rounded-xl bg-white/10 border border-white/15">
            <p className="font-display text-xl font-bold text-white tabular-nums">{data.applications.length}</p>
            <p className="text-xs text-[#D4DCE2]">Applications</p>
          </div>
          <div className="px-4 py-2 rounded-xl bg-[#16A9E0]/20 border border-[#16A9E0]/40">
            <p className="font-display text-xl font-bold text-[#16A9E0] tabular-nums">{completedApps.length}</p>
            <p className="text-xs text-[#D4DCE2]">Completed</p>
          </div>
        </div>
      </div>

      {actionMsg && (
        <div className="p-3.5 rounded-xl bg-[#16A9E0]/20 border border-[#16A9E0]/40 text-xs font-semibold text-white">
          {actionMsg}
        </div>
      )}

      <div className="flex flex-wrap gap-2 border-b border-white/15 pb-3">
        {[
          { id: 'opportunities', label: 'Available Opportunities' },
          { id: 'applications', label: `My Applications (${data.applications.length})` },
          { id: 'completed', label: `Completed Activities (${completedApps.length})` },
          { id: 'profile', label: 'Profile & Availability' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as typeof tab)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-xl whitespace-nowrap ${
              tab === t.id
                ? 'bg-[#16A9E0] text-white shadow-sm'
                : 'bg-white/10 text-[#D4DCE2] border border-white/15 hover:bg-white/20 hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'opportunities' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {data.opportunities.length === 0 ? (
            <div className="col-span-full p-10 glass-card rounded-2xl text-center text-sm text-[#D4DCE2]">
              No volunteer opportunities available right now.
            </div>
          ) : (
            data.opportunities.map((opp) => (
              <div key={opp.id} className="glass-card glass-card-hover rounded-2xl p-5 flex flex-col">
                <p className="text-xs font-semibold text-[#16A9E0]">{opp.organization_name}</p>
                <h2 className="mt-1 font-display text-lg font-bold text-white">{opp.title}</h2>
                <p className="mt-2 text-sm text-[#D4DCE2] flex-1">{opp.description}</p>
                <div className="mt-4 pt-3 border-t border-white/15 space-y-1 text-xs text-[#D4DCE2]">
                  <p className="flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5 text-[#16A9E0]" /> {opp.location}</p>
                  <p className="flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5 text-[#16A9E0]" /> {formatDate(opp.event_date)} · {opp.event_time}</p>
                  <p>Required Skills: {opp.required_skills}</p>
                </div>
                <div className="mt-4 flex gap-2">
                  {opp.my_application_status ? (
                    <span className="block w-full py-2 text-center text-xs font-semibold text-white bg-[#16A9E0]/20 border border-[#16A9E0]/40 rounded-xl">
                      Applied · Status: {opp.my_application_status}
                    </span>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => onNavigate({ page: 'volunteer-opportunity', opportunityId: opp.id })}
                        className="flex-1 py-2 text-xs font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl"
                      >
                        Details
                      </button>
                      <button
                        type="button"
                        onClick={() => setApplyingOpp(opp)}
                        className="flex-1 py-2 text-xs font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl"
                      >
                        Quick Apply
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'applications' && (
        <div className="space-y-3">
          {data.applications.length === 0 ? (
            <div className="p-10 glass-card rounded-2xl text-center text-sm text-[#D4DCE2]">
              You have not applied to any volunteer opportunities yet.
            </div>
          ) : (
            data.applications.map((app) => (
              <div key={app.id} className="glass-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-[#16A9E0]">{app.organization_name}</p>
                  <h3 className="font-display text-base font-bold text-white">{app.opportunity_title}</h3>
                  <p className="text-xs text-[#D4DCE2] mt-1">
                    {app.location} · {formatDate(app.event_date || '')} · {app.event_time}
                  </p>
                </div>
                <span
                  className={`text-xs font-semibold px-3 py-1 rounded-lg border self-start sm:self-center ${
                    app.status === 'Accepted' || app.status === 'Completed'
                      ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40'
                      : app.status === 'Rejected'
                      ? 'bg-red-500/20 text-red-200 border-red-400/40'
                      : 'bg-amber-500/20 text-amber-200 border-amber-400/40'
                  }`}
                >
                  {app.status}
                </span>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'completed' && (
        <div className="space-y-3">
          {completedApps.length === 0 ? (
            <div className="p-10 glass-card rounded-2xl text-center text-sm text-[#D4DCE2]">
              Completed volunteer activities will appear here once marked Completed by the host organization.
            </div>
          ) : (
            completedApps.map((app) => (
              <div key={app.id} className="glass-card rounded-2xl p-5 flex items-center justify-between">
                <div>
                  <h3 className="font-display font-bold text-white">{app.opportunity_title}</h3>
                  <p className="text-xs text-[#D4DCE2]">{app.organization_name} · {formatDate(app.event_date || '')}</p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-300">
                  <CheckCircle2 className="w-4 h-4" /> Completed
                </span>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'profile' && (
        <form onSubmit={handleSaveProfile} className="glass-card rounded-2xl p-6 max-w-lg space-y-4">
          <h2 className="font-display text-lg font-bold text-white">Update Profile &amp; Availability</h2>
          <div>
            <label className="block text-xs font-semibold text-[#D4DCE2] mb-1">Full Name</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-white/20 rounded-xl bg-[#101820]/80 text-white focus:outline-none focus:ring-2 focus:ring-[#16A9E0]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#D4DCE2] mb-1">Phone</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-white/20 rounded-xl bg-[#101820]/80 text-white focus:outline-none focus:ring-2 focus:ring-[#16A9E0]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#D4DCE2] mb-1">Location</label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-white/20 rounded-xl bg-[#101820]/80 text-white focus:outline-none focus:ring-2 focus:ring-[#16A9E0]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#D4DCE2] mb-1">Skills &amp; Interests</label>
            <input
              type="text"
              value={skills}
              onChange={(e) => setSkills(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-white/20 rounded-xl bg-[#101820]/80 text-white focus:outline-none focus:ring-2 focus:ring-[#16A9E0]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#D4DCE2] mb-1">Availability</label>
            <select
              value={availability}
              onChange={(e) => setAvailability(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-white/20 rounded-xl bg-[#15202B] text-white focus:outline-none focus:ring-2 focus:ring-[#16A9E0]"
            >
              <option>Weekends (Saturday &amp; Sunday)</option>
              <option>Weekdays (Morning)</option>
              <option>Weekdays (Evening)</option>
              <option>Flexible / Full Week</option>
            </select>
          </div>
          <button type="submit" className="px-5 py-2.5 text-sm font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl">
            Save Changes
          </button>
        </form>
      )}

      {applyingOpp && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <form onSubmit={handleApply} className="bg-[#15202B] text-white rounded-2xl border border-white/20 max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h2 className="font-display text-xl font-bold text-white">Join: {applyingOpp.title}</h2>
            <p className="text-xs text-[#D4DCE2]">{applyingOpp.organization_name} · {formatDate(applyingOpp.event_date)}</p>
            <div>
              <label className="block text-xs font-semibold text-[#D4DCE2] mb-1">Why would you like to volunteer? *</label>
              <textarea
                required
                rows={3}
                value={motivation}
                onChange={(e) => setMotivation(e.target.value)}
                placeholder="Share any relevant experience or how you can help..."
                className="w-full px-3.5 py-2 text-sm border border-white/20 rounded-xl bg-[#101820]/80 text-white placeholder-[#D4DCE2]/50 focus:outline-none focus:ring-2 focus:ring-[#16A9E0]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setApplyingOpp(null)} className="px-4 py-2 text-xs font-semibold text-[#D4DCE2] hover:text-white">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 text-xs font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl">
                Submit Application
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// -----------------------------------------------------------------------------
// ORGANIZER DASHBOARD
// -----------------------------------------------------------------------------
interface OrganizerDashboardData {
  profile: User;
  organization: OrganizationSummary & { bank_ifsc: string };
  documents: Array<{ id: number; doc_type: string; file_name: string; file_url: string }>;
  stats: {
    totalRaised: number;
    successfulDonationsCount: number;
    activeCampaignsCount: number;
    pendingApplicationsCount: number;
  };
  campaigns: Campaign[];
  donations: DonationRecord[];
  opportunities: VolunteerOpportunity[];
  volunteerApplications: VolunteerApplication[];
}

export function OrganizerDashboard({ onSignOut }: { onSignOut?: () => void }) {
  const [data, setData] = useState<OrganizerDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'overview' | 'campaigns' | 'volunteers' | 'reports' | 'profile'>('overview');
  const [notice, setNotice] = useState('');

  const [campModal, setCampModal] = useState(false);
  const [campTitle, setCampTitle] = useState('');
  const [campDesc, setCampDesc] = useState('');
  const [campCategory, setCampCategory] = useState('Education');
  const [campTarget, setCampTarget] = useState('100000');
  const [campStart, setCampStart] = useState('2026-12-01');
  const [campEnd, setCampEnd] = useState('2027-03-31');
  const [campBeneficiaries, setCampBeneficiaries] = useState('');
  const [campImg, setCampImg] = useState('');
  const [campDoc, setCampDoc] = useState('');

  const [oppModal, setOppModal] = useState(false);
  const [oppTitle, setOppTitle] = useState('');
  const [oppDesc, setOppDesc] = useState('');
  const [oppDate, setOppDate] = useState('2026-12-15');
  const [oppTime, setOppTime] = useState('10:00 AM – 01:00 PM');
  const [oppSkills, setOppSkills] = useState('');

  const [orgDesc, setOrgDesc] = useState('');
  const [orgPhone, setOrgPhone] = useState('');
  const [orgEmail, setOrgEmail] = useState('');
  const [orgAddress, setOrgAddress] = useState('');
  const [newDoc, setNewDoc] = useState<{ fileName: string; dataUrl: string } | null>(null);

  const loadData = () => {
    setLoading(true);
    apiFetch<OrganizerDashboardData>('/api/organizer/dashboard')
      .then((res) => {
        setData(res);
        setOrgDesc(res.organization.description);
        setOrgPhone(res.organization.contact_phone || '');
        setOrgEmail(res.organization.contact_email || '');
        setOrgAddress(res.organization.address || '');
        setCampCategory(res.organization.category);
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateCampaign = async (saveAsDraft: boolean) => {
    setNotice('');
    try {
      const res = await apiFetch<{ message: string }>('/api/organizer/campaigns', {
        method: 'POST',
        body: JSON.stringify({
          title: campTitle,
          description: campDesc,
          category: campCategory,
          targetAmount: Number(campTarget),
          startDate: campStart,
          endDate: campEnd,
          beneficiaryDetails: campBeneficiaries,
          imageDataUrl: campImg,
          supportingDocDataUrl: campDoc,
          saveAsDraft,
        }),
      });
      setNotice(res.message);
      setCampModal(false);
      setCampTitle('');
      setCampDesc('');
      setCampBeneficiaries('');
      loadData();
    } catch (err) {
      setNotice((err as Error).message);
    }
  };

  const handleCreateOpp = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ message: string }>('/api/organizer/opportunities', {
        method: 'POST',
        body: JSON.stringify({
          title: oppTitle,
          description: oppDesc,
          eventDate: oppDate,
          eventTime: oppTime,
          requiredSkills: oppSkills,
        }),
      });
      setNotice(res.message);
      setOppModal(false);
      setOppTitle('');
      setOppDesc('');
      loadData();
    } catch (err) {
      setNotice((err as Error).message);
    }
  };

  const handleUpdateApplication = async (id: number, status: 'Accepted' | 'Rejected' | 'Completed') => {
    try {
      const res = await apiFetch<{ message: string }>(`/api/organizer/applications/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setNotice(res.message);
      loadData();
    } catch (err) {
      setNotice((err as Error).message);
    }
  };

  const handleSaveOrgProfile = async (resubmit: boolean) => {
    try {
      const res = await apiFetch<{ message: string }>('/api/organizer/organization', {
        method: 'PATCH',
        body: JSON.stringify({
          description: orgDesc,
          contactPhone: orgPhone,
          contactEmail: orgEmail,
          address: orgAddress,
          resubmitForReview: resubmit,
          newDocument: newDoc,
        }),
      });
      setNotice(res.message);
      setNewDoc(null);
      loadData();
    } catch (err) {
      setNotice((err as Error).message);
    }
  };

  const exportCsvReport = () => {
    if (!data) return;
    const rows = [
      ['Date', 'Donor Name', 'Campaign', 'Amount (INR)', 'Status', 'Receipt Number', 'Transaction Ref'],
      ...data.donations.map((d) => [
        d.created_at,
        d.is_anonymous ? 'Anonymous' : d.donor_name,
        d.campaign_title || 'General Fund',
        String(d.amount),
        d.payment_status,
        d.receipt_number || '',
        d.transaction_ref || '',
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${data.organization.name.replace(/\s+/g, '_')}_Donations_Report.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12">
        <div className="h-64 rounded-2xl bg-white/10 animate-pulse" />
      </div>
    );
  }
  if (error || !data) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12">
        <div className="glass-card rounded-2xl p-6 text-red-300 font-medium">{error || 'Unable to load organizer dashboard.'}</div>
      </div>
    );
  }

  const org = data.organization;
  const isApproved = org.status === 'Approved';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header & Verification Status */}
      <div className="glass-card rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-xl overflow-hidden border border-white/20 shrink-0 bg-[#15202B]">
            <ResilientImage src={org.logo_url} alt={org.name} className="w-full h-full object-cover" />
          </div>
          <div>
            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-[#D4DCE2]">Organizer Dashboard</span>
              <span className="text-white/30">·</span>
              <span
                className={`font-semibold ${
                  isApproved
                    ? 'text-emerald-300'
                    : org.status === 'Rejected'
                    ? 'text-red-300'
                    : 'text-amber-300'
                }`}
              >
                Verification Status: {org.status}
              </span>
            </div>
            <h1 className="font-display text-2xl font-bold text-white mt-0.5">{org.name}</h1>
            <p className="text-xs text-[#D4DCE2]/80">
              Reg: {org.registration_number} · {org.city}, {org.state}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            disabled={!isApproved}
            onClick={() => setCampModal(true)}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl inline-flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Create Campaign
          </button>
          <button
            type="button"
            disabled={!isApproved}
            onClick={() => setOppModal(true)}
            className="px-4 py-2 text-xs font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl disabled:opacity-40"
          >
            Post Volunteer Event
          </button>
          {onSignOut && (
            <button
              type="button"
              onClick={onSignOut}
              className="px-4 py-2 text-xs font-semibold text-[#D4DCE2] hover:text-white bg-white/5 hover:bg-white/15 border border-white/20 rounded-xl inline-flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              Sign Out
            </button>
          )}
        </div>
      </div>

      {!isApproved && (
        <div className="p-5 rounded-2xl bg-amber-500/15 border border-amber-400/40 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="text-sm text-amber-100">
            <p className="font-semibold text-white">Organization Verification: {org.status}</p>
            <p className="mt-1">
              {org.status === 'Pending' &&
                'Your organization registration is awaiting admin review. Public listings and campaign creation will unlock once approved.'}
              {org.status === 'Documents Required' &&
                'Our admin team requested additional documents or corrections. Please upload updated documents under Edit Organization Profile and resubmit.'}
              {org.status === 'Rejected' &&
                'Your registration was not approved. Review the admin note below and update your profile if resubmitting.'}
            </p>
            {org.admin_note && (
              <p className="mt-2 p-2.5 rounded-lg bg-[#101820]/70 border border-amber-400/30 text-xs text-white">
                <strong>Admin Reviewer Note:</strong> {org.admin_note}
              </p>
            )}
          </div>
        </div>
      )}

      {notice && (
        <div className="p-3.5 rounded-xl bg-[#16A9E0]/20 border border-[#16A9E0]/40 text-xs font-semibold text-white">
          {notice}
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card p-5 rounded-2xl">
          <p className="text-xs text-[#D4DCE2]">Total Amount Raised</p>
          <p className="mt-2 font-display text-2xl font-bold text-[#16A9E0] tabular-nums">
            {formatInr(data.stats.totalRaised)}
          </p>
        </div>
        <div className="glass-card p-5 rounded-2xl">
          <p className="text-xs text-[#D4DCE2]">Successful Donations</p>
          <p className="mt-2 font-display text-2xl font-bold text-white tabular-nums">
            {data.stats.successfulDonationsCount}
          </p>
        </div>
        <div className="glass-card p-5 rounded-2xl">
          <p className="text-xs text-[#D4DCE2]">Active Campaigns</p>
          <p className="mt-2 font-display text-2xl font-bold text-white tabular-nums">
            {data.stats.activeCampaignsCount}
          </p>
        </div>
        <div className="glass-card p-5 rounded-2xl">
          <p className="text-xs text-[#D4DCE2]">Pending Volunteers</p>
          <p className="mt-2 font-display text-2xl font-bold text-amber-400 tabular-nums">
            {data.stats.pendingApplicationsCount}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-white/15 pb-3">
        {[
          { id: 'overview', label: 'Recent Donations' },
          { id: 'campaigns', label: `Campaigns (${data.campaigns.length})` },
          { id: 'volunteers', label: `Volunteer Applications (${data.volunteerApplications.length})` },
          { id: 'reports', label: 'Donation Reports' },
          { id: 'profile', label: 'Edit Organization Profile' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as typeof tab)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-xl whitespace-nowrap ${
              tab === t.id
                ? 'bg-[#16A9E0] text-white shadow-sm'
                : 'bg-white/10 text-[#D4DCE2] border border-white/15 hover:bg-white/20 hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="glass-card rounded-2xl overflow-x-auto">
          {data.donations.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#D4DCE2]">No donations received yet.</div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="bg-white/5 border-b border-white/15 text-xs text-[#D4DCE2]">
                <tr>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Donor</th>
                  <th className="py-3 px-4">Campaign</th>
                  <th className="py-3 px-4">Amount</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {data.donations.map((d) => (
                  <tr key={d.id} className="hover:bg-white/5">
                    <td className="py-3 px-4 text-xs text-[#D4DCE2] tabular-nums">{formatDate(d.created_at)}</td>
                    <td className="py-3 px-4 font-medium text-white">
                      {d.is_anonymous ? 'Anonymous Supporter' : d.donor_name}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#D4DCE2]">{d.campaign_title || 'General Fund'}</td>
                    <td className="py-3 px-4 font-semibold text-white tabular-nums">{formatInr(d.amount)}</td>
                    <td className="py-3 px-4 text-xs font-semibold text-[#16A9E0]">{d.payment_status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === 'campaigns' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {data.campaigns.length === 0 ? (
            <div className="col-span-full p-10 glass-card rounded-2xl text-center text-sm text-[#D4DCE2]">
              No campaigns created yet.
            </div>
          ) : (
            data.campaigns.map((camp) => {
              const pct = Math.min(100, Math.round((camp.amount_raised / Math.max(1, camp.target_amount)) * 100));
              return (
                <div key={camp.id} className="glass-card rounded-2xl p-5 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#D4DCE2] font-medium">{camp.category}</span>
                    <span className="font-semibold text-[#16A9E0]">{camp.status}</span>
                  </div>
                  <h3 className="font-display text-lg font-bold text-white">{camp.title}</h3>
                  <p className="text-sm text-[#D4DCE2] line-clamp-2">{camp.description}</p>
                  <div className="flex justify-between text-xs tabular-nums">
                    <span className="font-semibold text-white">{formatInr(camp.amount_raised)} raised</span>
                    <span className="text-[#D4DCE2]">Goal {formatInr(camp.target_amount)} ({pct}%)</span>
                  </div>
                  <div className="h-2 bg-white/15 rounded-full overflow-hidden">
                    <div className="h-full bg-[#16A9E0]" style={{ width: `${pct}%` }} />
                  </div>
                  {camp.admin_note && <p className="text-xs text-[#D4DCE2]/75">Admin Note: {camp.admin_note}</p>}
                  {camp.status === 'Draft' && (
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/api/organizer/campaigns/${camp.id}/submit`, { method: 'PATCH' });
                        setNotice('Campaign submitted for admin approval.');
                        loadData();
                      }}
                      className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl"
                    >
                      Submit for Admin Approval
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === 'volunteers' && (
        <div className="space-y-3">
          {data.volunteerApplications.length === 0 ? (
            <div className="p-10 glass-card rounded-2xl text-center text-sm text-[#D4DCE2]">
              No volunteer applications received yet.
            </div>
          ) : (
            data.volunteerApplications.map((app) => (
              <div key={app.id} className="glass-card rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-[#16A9E0]">{app.opportunity_title}</p>
                  <h3 className="font-display font-bold text-white mt-0.5">{app.volunteer_name}</h3>
                  <p className="text-xs text-[#D4DCE2]">
                    {app.volunteer_email} · {app.volunteer_phone} · Skills: {app.volunteer_skills}
                  </p>
                  <p className="text-sm text-[#D4DCE2] mt-2">&ldquo;{app.motivation}&rdquo;</p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <span className="text-xs font-semibold text-[#D4DCE2] mr-2">Status: {app.status}</span>
                  <button
                    type="button"
                    onClick={() => handleUpdateApplication(app.id, 'Accepted')}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-lg"
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUpdateApplication(app.id, 'Completed')}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-white/10 border border-white/20 hover:bg-white/20 rounded-lg"
                  >
                    Mark Completed
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUpdateApplication(app.id, 'Rejected')}
                    className="px-3 py-1.5 text-xs font-semibold text-red-200 bg-red-500/20 border border-red-400/40 hover:bg-red-500/30 rounded-lg"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'reports' && (
        <div className="glass-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-bold text-white">Donation Settlement Reports</h2>
              <p className="text-xs text-[#D4DCE2]">Verified bank account: {org.bank_name} ({org.bank_account_masked})</p>
            </div>
            <button
              type="button"
              onClick={exportCsvReport}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl inline-flex items-center gap-1.5"
            >
              <Download className="w-4 h-4" />
              Export CSV Report
            </button>
          </div>
          <p className="text-sm text-[#D4DCE2]">
            Total settled donations: <strong className="text-white tabular-nums">{formatInr(data.stats.totalRaised)}</strong> across{' '}
            <strong className="text-white tabular-nums">{data.stats.successfulDonationsCount}</strong> verified transactions.
          </p>
        </div>
      )}

      {tab === 'profile' && (
        <div className="glass-card rounded-2xl p-6 max-w-2xl space-y-4">
          <h2 className="font-display text-lg font-bold text-white">Edit Organization Profile &amp; Documents</h2>
          <div>
            <label className="block text-xs font-semibold text-[#D4DCE2] mb-1">About Organization</label>
            <textarea
              rows={4}
              value={orgDesc}
              onChange={(e) => setOrgDesc(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-white/20 rounded-xl bg-[#101820]/80 text-white focus:outline-none focus:ring-2 focus:ring-[#16A9E0]"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#D4DCE2] mb-1">Contact Phone</label>
              <input
                type="tel"
                value={orgPhone}
                onChange={(e) => setOrgPhone(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-white/20 rounded-xl bg-[#101820]/80 text-white focus:outline-none focus:ring-2 focus:ring-[#16A9E0]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#D4DCE2] mb-1">Contact Email</label>
              <input
                type="email"
                value={orgEmail}
                onChange={(e) => setOrgEmail(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-white/20 rounded-xl bg-[#101820]/80 text-white focus:outline-none focus:ring-2 focus:ring-[#16A9E0]"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#D4DCE2] mb-1">Street Address</label>
            <input
              type="text"
              value={orgAddress}
              onChange={(e) => setOrgAddress(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-white/20 rounded-xl bg-[#101820]/80 text-white focus:outline-none focus:ring-2 focus:ring-[#16A9E0]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#D4DCE2] mb-1">Upload Additional Verification Document (Optional)</label>
            <input
              type="file"
              accept=".pdf,image/png,image/jpeg,image/webp"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) setNewDoc({ fileName: f.name, dataUrl: await readFileAsDataUrl(f) });
              }}
              className="w-full text-xs text-[#D4DCE2] file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-white/15 file:text-white"
            />
          </div>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => handleSaveOrgProfile(false)}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl"
            >
              Save Changes
            </button>
            {(org.status === 'Documents Required' || org.status === 'Rejected') && (
              <button
                type="button"
                onClick={() => handleSaveOrgProfile(true)}
                className="px-5 py-2.5 text-sm font-semibold text-amber-200 bg-amber-500/20 border border-amber-400/40 hover:bg-amber-500/30 rounded-xl inline-flex items-center gap-1.5"
              >
                <RefreshCw className="w-4 h-4" />
                Save &amp; Resubmit for Admin Review
              </button>
            )}
          </div>
        </div>
      )}

      {/* Create Campaign Modal */}
      {campModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto" role="dialog" aria-modal="true">
          <div className="bg-[#15202B] text-white rounded-2xl border border-white/20 max-w-xl w-full p-6 space-y-4 my-8 shadow-2xl">
            <h2 className="font-display text-xl font-bold text-white">Create Fundraising Campaign</h2>
            <div>
              <label className="block text-xs font-semibold text-[#D4DCE2] mb-1">Campaign Title *</label>
              <input
                type="text"
                value={campTitle}
                onChange={(e) => setCampTitle(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-white/20 rounded-xl bg-[#101820]/80 text-white"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#D4DCE2] mb-1">Category</label>
                <select
                  value={campCategory}
                  onChange={(e) => setCampCategory(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-white/20 rounded-xl bg-[#101820] text-white"
                >
                  <option>Education</option>
                  <option>Food Relief</option>
                  <option>Elderly Care</option>
                  <option>Old Age Homes</option>
                  <option>Orphanages</option>
                  <option>Healthcare</option>
                  <option>Clean Water</option>
                  <option>Community Support</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#D4DCE2] mb-1">Target Amount (INR) *</label>
                <input
                  type="number"
                  min={1000}
                  value={campTarget}
                  onChange={(e) => setCampTarget(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-white/20 rounded-xl bg-[#101820]/80 text-white"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#D4DCE2] mb-1">Start Date *</label>
                <input
                  type="date"
                  value={campStart}
                  onChange={(e) => setCampStart(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-white/20 rounded-xl bg-[#101820]/80 text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#D4DCE2] mb-1">End Date *</label>
                <input
                  type="date"
                  value={campEnd}
                  onChange={(e) => setCampEnd(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-white/20 rounded-xl bg-[#101820]/80 text-white"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#D4DCE2] mb-1">Campaign Description *</label>
              <textarea
                rows={3}
                value={campDesc}
                onChange={(e) => setCampDesc(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-white/20 rounded-xl bg-[#101820]/80 text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#D4DCE2] mb-1">Beneficiary Details *</label>
              <input
                type="text"
                value={campBeneficiaries}
                onChange={(e) => setCampBeneficiaries(e.target.value)}
                placeholder="Who will directly benefit and how?"
                className="w-full px-3.5 py-2 text-sm border border-white/20 rounded-xl bg-[#101820]/80 text-white"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#D4DCE2] mb-1">Campaign Image</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) setCampImg(await readFileAsDataUrl(f));
                  }}
                  className="w-full text-xs text-[#D4DCE2] file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:bg-white/15 file:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#D4DCE2] mb-1">Supporting Document</label>
                <input
                  type="file"
                  accept=".pdf,image/*"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) setCampDoc(await readFileAsDataUrl(f));
                  }}
                  className="w-full text-xs text-[#D4DCE2] file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:bg-white/15 file:text-white"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setCampModal(false)} className="px-4 py-2 text-xs font-semibold text-[#D4DCE2] hover:text-white">
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleCreateCampaign(true)}
                className="px-4 py-2 text-xs font-semibold text-white bg-white/10 border border-white/20 hover:bg-white/20 rounded-xl"
              >
                Save Draft
              </button>
              <button
                type="button"
                onClick={() => handleCreateCampaign(false)}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl"
              >
                Submit for Admin Approval
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Opportunity Modal */}
      {oppModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <form onSubmit={handleCreateOpp} className="bg-[#15202B] text-white rounded-2xl border border-white/20 max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h2 className="font-display text-xl font-bold text-white">Post Volunteer Opportunity</h2>
            <div>
              <label className="block text-xs font-semibold text-[#D4DCE2] mb-1">Opportunity Title *</label>
              <input
                type="text"
                required
                value={oppTitle}
                onChange={(e) => setOppTitle(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-white/20 rounded-xl bg-[#101820]/80 text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#D4DCE2] mb-1">Description *</label>
              <textarea
                required
                rows={3}
                value={oppDesc}
                onChange={(e) => setOppDesc(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-white/20 rounded-xl bg-[#101820]/80 text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#D4DCE2] mb-1">Date *</label>
                <input
                  type="date"
                  required
                  value={oppDate}
                  onChange={(e) => setOppDate(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-white/20 rounded-xl bg-[#101820]/80 text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#D4DCE2] mb-1">Time</label>
                <input
                  type="text"
                  value={oppTime}
                  onChange={(e) => setOppTime(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-white/20 rounded-xl bg-[#101820]/80 text-white"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#D4DCE2] mb-1">Required Skills</label>
              <input
                type="text"
                value={oppSkills}
                onChange={(e) => setOppSkills(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-white/20 rounded-xl bg-[#101820]/80 text-white"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setOppModal(false)} className="px-4 py-2 text-xs font-semibold text-[#D4DCE2] hover:text-white">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 text-xs font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl">
                Publish Opportunity
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
