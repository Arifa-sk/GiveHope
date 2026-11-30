import { FormEvent, useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  CreditCard,
  FileText,
  LayoutDashboard,
  Mail,
  MessageSquare,
  Settings,
  ShieldCheck,
  Star,
  Users,
  XCircle,
} from 'lucide-react';
import { apiFetch, buildAuthenticatedFileUrl, formatDate, formatInr } from '../lib/api';
import { Campaign, DonationRecord, OrganizationSummary, Review, User, VolunteerApplication } from '../types/givehope';
import { ResilientImage } from '../components/ResilientImage';

interface AdminOverviewData {
  stats: {
    totalUsers: number;
    approvedOrganizations: number;
    pendingOrganizations: number;
    activeCampaigns: number;
    pendingCampaigns: number;
    totalSuccessfulDonationsInr: number;
    successfulDonationsCount: number;
    pendingReviewsCount: number;
  };
  organizations: Array<
    OrganizationSummary & {
      organizer_name: string;
      organizer_email: string;
      organizer_phone: string;
      bank_ifsc: string;
      gallery_urls_json: string;
    }
  >;
  documents: Array<{ id: number; organization_id: number; doc_type: string; file_name: string; file_url: string; mime_type: string }>;
  campaigns: Array<Campaign & { organizer_email: string; organizer_name: string }>;
  users: User[];
  donations: DonationRecord[];
  transactions: Array<{
    id: number;
    donation_id: number;
    gateway: string;
    gateway_order_id: string;
    gateway_payment_id: string;
    amount: number;
    status: string;
    donor_name: string;
    organization_name: string;
    created_at: string;
  }>;
  volunteerApplications: VolunteerApplication[];
  reviews: Review[];
  contactMessages: Array<{
    id: number;
    name: string;
    email: string;
    phone: string;
    subject: string;
    message: string;
    status: string;
    created_at: string;
  }>;
  emailLogs: Array<{
    id: number;
    recipient_email: string;
    recipient_name: string;
    template_type: string;
    subject: string;
    provider: string;
    delivery_status: string;
    has_pdf_attachment: number;
    preview_text: string;
    created_at: string;
  }>;
  settings: Record<string, string>;
}

type AdminSection =
  | 'overview'
  | 'organizations'
  | 'campaigns'
  | 'reviews'
  | 'users'
  | 'donations'
  | 'transactions'
  | 'volunteers'
  | 'messages'
  | 'emails'
  | 'reports'
  | 'settings';

export function AdminDashboard() {
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [section, setSection] = useState<AdminSection>('overview');
  const [notice, setNotice] = useState('');

  const [selectedOrgId, setSelectedOrgId] = useState<number | null>(null);
  const [orgNote, setOrgNote] = useState('');
  const [campNotes, setCampNotes] = useState<Record<number, string>>({});
  const [reviewNotes, setReviewNotes] = useState<Record<number, string>>({});

  const [settingsForm, setSettingsForm] = useState<Record<string, string>>({});

  const loadData = () => {
    setLoading(true);
    apiFetch<AdminOverviewData>('/api/admin/overview')
      .then((res) => {
        setData(res);
        setSettingsForm(res.settings);
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleOrgDecision = async (
    orgId: number,
    status: 'Approved' | 'Rejected' | 'Documents Required'
  ) => {
    setNotice('');
    try {
      const res = await apiFetch<{ message: string }>(`/api/admin/organizations/${orgId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, adminNote: orgNote }),
      });
      setNotice(res.message);
      setOrgNote('');
      setSelectedOrgId(null);
      loadData();
    } catch (err) {
      setNotice((err as Error).message);
    }
  };

  const handleCampaignDecision = async (campId: number, status: 'Active' | 'Rejected' | 'Completed') => {
    setNotice('');
    try {
      const res = await apiFetch<{ message: string }>(`/api/admin/campaigns/${campId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, adminNote: campNotes[campId] || '' }),
      });
      setNotice(res.message);
      loadData();
    } catch (err) {
      setNotice((err as Error).message);
    }
  };

  const handleReviewDecision = async (reviewId: number, status: 'Approved' | 'Rejected') => {
    setNotice('');
    try {
      const res = await apiFetch<{ message: string }>(`/api/admin/reviews/${reviewId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, adminNote: reviewNotes[reviewId] || '' }),
      });
      setNotice(res.message);
      loadData();
    } catch (err) {
      setNotice((err as Error).message);
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ message: string }>('/api/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify(settingsForm),
      });
      setNotice(res.message);
      loadData();
    } catch (err) {
      setNotice((err as Error).message);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12">
        <div className="h-80 rounded-2xl bg-white/10 animate-pulse" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12">
        <div className="glass-card rounded-2xl p-6 text-red-300 font-medium">{error || 'Unable to load Admin Dashboard.'}</div>
      </div>
    );
  }

  const navItems: Array<{ id: AdminSection; label: string; icon: typeof LayoutDashboard; badge?: number }> = [
    { id: 'overview', label: 'Dashboard Overview', icon: LayoutDashboard },
    { id: 'organizations', label: 'Organization Verification', icon: Building2, badge: data.stats.pendingOrganizations },
    { id: 'campaigns', label: 'Campaign Approval', icon: ShieldCheck, badge: data.stats.pendingCampaigns },
    { id: 'reviews', label: 'Review Moderation', icon: Star, badge: data.stats.pendingReviewsCount },
    { id: 'users', label: 'User Management', icon: Users },
    { id: 'donations', label: 'Donation Management', icon: FileText },
    { id: 'transactions', label: 'Payment Transactions', icon: CreditCard },
    { id: 'volunteers', label: 'Volunteer Applications', icon: Users },
    { id: 'messages', label: 'Contact Messages', icon: MessageSquare },
    { id: 'emails', label: 'Email Outbox Logs', icon: Mail },
    { id: 'reports', label: 'Reports', icon: FileText },
    { id: 'settings', label: 'Platform Settings', icon: Settings },
  ];

  const inspectedOrg = data.organizations.find((o) => o.id === selectedOrgId);
  const inspectedDocs = data.documents.filter((d) => d.organization_id === selectedOrgId);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-6 glass-card rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#16A9E0]">Restricted Administration Console</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">GiveHope Admin Dashboard</h1>
        </div>
        <button
          type="button"
          onClick={loadData}
          className="px-4 py-2 text-xs font-semibold text-white bg-white/10 border border-white/20 rounded-xl hover:bg-white/20 self-start transition-colors"
        >
          Refresh Data
        </button>
      </div>

      {notice && (
        <div className="mb-6 p-3.5 rounded-xl bg-[#16A9E0]/20 border border-[#16A9E0]/40 text-xs font-semibold text-white">
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Sidebar */}
        <aside className="lg:col-span-3 glass-card rounded-2xl p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 text-xs font-semibold rounded-xl text-left transition-colors ${
                  active ? 'bg-[#16A9E0] text-white shadow-sm' : 'text-[#D4DCE2] hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2 truncate">
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span
                    className={`font-mono text-[11px] px-1.5 py-0.5 rounded tabular-nums ${
                      active ? 'bg-white/25 text-white' : 'bg-amber-500/25 text-amber-200'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </aside>

        {/* Main Panel */}
        <div className="lg:col-span-9 space-y-6">
          {section === 'overview' && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                <div className="glass-card p-4 rounded-2xl">
                  <p className="text-xs text-[#D4DCE2]">Total Registered Users</p>
                  <p className="mt-1 font-display text-2xl font-bold text-white tabular-nums">{data.stats.totalUsers}</p>
                </div>
                <div className="glass-card p-4 rounded-2xl">
                  <p className="text-xs text-[#D4DCE2]">Approved Organizations</p>
                  <p className="mt-1 font-display text-2xl font-bold text-[#16A9E0] tabular-nums">
                    {data.stats.approvedOrganizations}
                  </p>
                </div>
                <div className="glass-card p-4 rounded-2xl">
                  <p className="text-xs text-[#D4DCE2]">Pending Org Registrations</p>
                  <p className="mt-1 font-display text-2xl font-bold text-amber-400 tabular-nums">
                    {data.stats.pendingOrganizations}
                  </p>
                </div>
                <div className="glass-card p-4 rounded-2xl">
                  <p className="text-xs text-[#D4DCE2]">Active Campaigns</p>
                  <p className="mt-1 font-display text-2xl font-bold text-white tabular-nums">{data.stats.activeCampaigns}</p>
                </div>
                <div className="glass-card p-4 rounded-2xl">
                  <p className="text-xs text-[#D4DCE2]">Successful Donations</p>
                  <p className="mt-1 font-display text-2xl font-bold text-[#16A9E0] tabular-nums">
                    {formatInr(data.stats.totalSuccessfulDonationsInr)}
                  </p>
                </div>
                <div className="glass-card p-4 rounded-2xl">
                  <p className="text-xs text-[#D4DCE2]">Reviews Pending Moderation</p>
                  <p className="mt-1 font-display text-2xl font-bold text-amber-400 tabular-nums">
                    {data.stats.pendingReviewsCount}
                  </p>
                </div>
              </div>

              <div className="glass-card rounded-2xl p-5">
                <h2 className="font-display text-base font-bold text-white mb-3">Recent Platform Activity</h2>
                <div className="space-y-2.5 text-sm">
                  {data.donations.slice(0, 5).map((d) => (
                    <div key={d.id} className="flex items-center justify-between py-2 border-b border-white/10 last:border-0">
                      <span className="text-[#D4DCE2]">
                        <strong className="text-white">{d.donor_name}</strong> donated to{' '}
                        <strong className="text-white">{d.organization_name}</strong> ({d.payment_status})
                      </span>
                      <span className="font-semibold tabular-nums text-[#16A9E0]">{formatInr(d.amount)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {section === 'organizations' && (
            <div className="space-y-4">
              {inspectedOrg ? (
                <div className="glass-card rounded-2xl p-6 space-y-6">
                  <div className="flex items-center justify-between border-b border-white/15 pb-4">
                    <div>
                      <p className="text-xs font-semibold text-[#16A9E0]">Inspecting Organization Registration</p>
                      <h2 className="font-display text-xl font-bold text-white">{inspectedOrg.name}</h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedOrgId(null)}
                      className="px-3.5 py-1.5 text-xs font-semibold text-white bg-white/10 border border-white/20 hover:bg-white/20 rounded-xl"
                    >
                      Back to List
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-[#D4DCE2]">
                    <div className="space-y-1.5">
                      <p><strong className="text-white">Status:</strong> {inspectedOrg.status}</p>
                      <p><strong className="text-white">Type:</strong> {inspectedOrg.org_type}</p>
                      <p><strong className="text-white">Reg. Number:</strong> <span className="font-mono text-white">{inspectedOrg.registration_number}</span></p>
                      <p><strong className="text-white">Category:</strong> {inspectedOrg.category}</p>
                      <p><strong className="text-white">Address:</strong> {inspectedOrg.address}, {inspectedOrg.city}, {inspectedOrg.state} – {inspectedOrg.pin_code}</p>
                    </div>
                    <div className="space-y-1.5">
                      <p><strong className="text-white">Organizer:</strong> {inspectedOrg.organizer_name} ({inspectedOrg.organizer_email})</p>
                      <p><strong className="text-white">Contact Phone:</strong> {inspectedOrg.contact_phone}</p>
                      <p><strong className="text-white">Bank Holder:</strong> {inspectedOrg.bank_account_holder}</p>
                      <p><strong className="text-white">Bank Details:</strong> {inspectedOrg.bank_name} · {inspectedOrg.bank_account_masked} · IFSC {inspectedOrg.bank_ifsc}</p>
                    </div>
                  </div>

                  <div>
                    <h3 className="font-display text-sm font-bold text-white mb-2">Description</h3>
                    <p className="text-sm text-[#D4DCE2] bg-white/5 p-3.5 rounded-xl border border-white/15">{inspectedOrg.description}</p>
                  </div>

                  <div>
                    <h3 className="font-display text-sm font-bold text-white mb-2">Submitted Verification Documents</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {inspectedDocs.map((doc) => (
                        <a
                          key={doc.id}
                          href={buildAuthenticatedFileUrl(doc.file_url)}
                          target="_blank"
                          rel="noreferrer"
                          className="p-3 rounded-xl border border-white/15 bg-white/5 hover:border-[#16A9E0] flex items-center justify-between text-xs"
                        >
                          <div>
                            <p className="font-semibold text-white uppercase">{doc.doc_type.replace(/_/g, ' ')}</p>
                            <p className="text-[#D4DCE2] truncate max-w-[22ch]">{doc.file_name}</p>
                          </div>
                          <span className="text-[#16A9E0] font-semibold">Open File →</span>
                        </a>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h3 className="font-display text-sm font-bold text-white mb-2">Organization Images</h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      <div className="aspect-[4/3] rounded-xl overflow-hidden border border-white/15 bg-[#15202B]">
                        <ResilientImage src={inspectedOrg.logo_url} alt="Logo" className="w-full h-full object-cover" />
                      </div>
                      <div className="aspect-[4/3] rounded-xl overflow-hidden border border-white/15 bg-[#15202B]">
                        <ResilientImage src={inspectedOrg.cover_url} alt="Cover" className="w-full h-full object-cover" />
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-white/15 space-y-3">
                    <label className="block text-xs font-semibold text-[#D4DCE2]">Internal Review / Feedback Note</label>
                    <textarea
                      rows={2}
                      value={orgNote}
                      onChange={(e) => setOrgNote(e.target.value)}
                      placeholder="Enter verification notes or document correction instructions..."
                      className="w-full px-3.5 py-2 text-sm border border-white/20 rounded-xl bg-[#101820]/80 text-white placeholder-[#D4DCE2]/50"
                    />
                    <div className="flex flex-wrap gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleOrgDecision(inspectedOrg.id, 'Approved')}
                        className="px-4 py-2 text-xs font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl"
                      >
                        Approve Organization
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOrgDecision(inspectedOrg.id, 'Documents Required')}
                        className="px-4 py-2 text-xs font-semibold text-amber-200 bg-amber-500/20 border border-amber-400/40 hover:bg-amber-500/30 rounded-xl"
                      >
                        Request Additional Documents
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOrgDecision(inspectedOrg.id, 'Rejected')}
                        className="px-4 py-2 text-xs font-semibold text-red-200 bg-red-500/20 border border-red-400/40 hover:bg-red-500/30 rounded-xl"
                      >
                        Reject Organization
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                data.organizations.map((org) => (
                  <div key={org.id} className="glass-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-semibold text-[#D4DCE2]">{org.category}</span>
                        <span className="text-white/30">·</span>
                        <span
                          className={`font-semibold ${
                            org.status === 'Approved'
                              ? 'text-emerald-300'
                              : org.status === 'Rejected'
                              ? 'text-red-300'
                              : 'text-amber-300'
                          }`}
                        >
                          {org.status}
                        </span>
                      </div>
                      <h3 className="font-display text-lg font-bold text-white mt-0.5">{org.name}</h3>
                      <p className="text-xs text-[#D4DCE2]">
                        Reg: {org.registration_number} · {org.city}, {org.state} · Organizer: {org.organizer_name}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedOrgId(org.id);
                        setOrgNote(org.admin_note || '');
                      }}
                      className="px-4 py-2 text-xs font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl whitespace-nowrap shrink-0"
                    >
                      Review Details &amp; Docs
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {section === 'campaigns' && (
            <div className="space-y-4">
              {data.campaigns.map((camp) => (
                <div key={camp.id} className="glass-card rounded-2xl p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-[#16A9E0]">{camp.organization_name} · {camp.category}</p>
                      <h3 className="font-display text-lg font-bold text-white">{camp.title}</h3>
                    </div>
                    <span className="text-xs font-semibold text-[#16A9E0]">{camp.status}</span>
                  </div>
                  <p className="text-sm text-[#D4DCE2]">{camp.description}</p>
                  <p className="text-xs text-[#D4DCE2] tabular-nums">
                    Goal: {formatInr(camp.target_amount)} · Raised: {formatInr(camp.amount_raised)} · Beneficiaries: {camp.beneficiary_details}
                  </p>
                  <div className="flex flex-col sm:flex-row gap-2 pt-2">
                    <input
                      type="text"
                      placeholder="Optional admin note..."
                      value={campNotes[camp.id] ?? camp.admin_note ?? ''}
                      onChange={(e) => setCampNotes({ ...campNotes, [camp.id]: e.target.value })}
                      className="flex-1 px-3 py-1.5 text-xs border border-white/20 rounded-xl bg-[#101820]/80 text-white placeholder-[#D4DCE2]/50"
                    />
                    <button
                      type="button"
                      onClick={() => handleCampaignDecision(camp.id, 'Active')}
                      className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCampaignDecision(camp.id, 'Completed')}
                      className="px-3.5 py-1.5 text-xs font-semibold text-white bg-white/10 border border-white/20 hover:bg-white/20 rounded-xl"
                    >
                      Complete
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCampaignDecision(camp.id, 'Rejected')}
                      className="px-3.5 py-1.5 text-xs font-semibold text-red-200 bg-red-500/20 border border-red-400/40 hover:bg-red-500/30 rounded-xl"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {section === 'reviews' && (
            <div className="space-y-4">
              {data.reviews.length === 0 ? (
                <div className="p-10 glass-card rounded-2xl text-center text-sm text-[#D4DCE2]">
                  No donor reviews submitted yet.
                </div>
              ) : (
                data.reviews.map((rev) => (
                  <div key={rev.id} className="glass-card rounded-2xl p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs text-[#D4DCE2]">
                          Organization: <strong className="text-white">{rev.organization_name}</strong> · Donor: {rev.donor_name} ({rev.donor_email})
                        </p>
                        <h3 className="font-display font-bold text-white mt-1">{rev.title}</h3>
                      </div>
                      <span
                        className={`text-xs font-semibold ${
                          rev.status === 'Approved'
                            ? 'text-emerald-300'
                            : rev.status === 'Rejected'
                            ? 'text-red-300'
                            : 'text-amber-300'
                        }`}
                      >
                        {rev.status}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star key={n} className={`w-4 h-4 ${n <= rev.rating ? 'text-amber-400 fill-amber-400' : 'text-white/25'}`} />
                      ))}
                    </div>
                    <p className="text-sm text-[#D4DCE2]">{rev.comment}</p>
                    <div className="flex flex-col sm:flex-row gap-2 pt-2">
                      <input
                        type="text"
                        placeholder="Moderation note..."
                        value={reviewNotes[rev.id] ?? rev.admin_note ?? ''}
                        onChange={(e) => setReviewNotes({ ...reviewNotes, [rev.id]: e.target.value })}
                        className="flex-1 px-3 py-1.5 text-xs border border-white/20 rounded-xl bg-[#101820]/80 text-white placeholder-[#D4DCE2]/50"
                      />
                      <button
                        type="button"
                        onClick={() => handleReviewDecision(rev.id, 'Approved')}
                        className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl inline-flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReviewDecision(rev.id, 'Rejected')}
                        className="px-3.5 py-1.5 text-xs font-semibold text-red-200 bg-red-500/20 border border-red-400/40 hover:bg-red-500/30 rounded-xl inline-flex items-center gap-1"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Reject
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {section === 'users' && (
            <div className="glass-card rounded-2xl overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-white/5 border-b border-white/15 text-xs text-[#D4DCE2]">
                  <tr>
                    <th className="py-3 px-4">Name</th>
                    <th className="py-3 px-4">Email</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">Location</th>
                    <th className="py-3 px-4">Joined</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {data.users.map((u) => (
                    <tr key={u.id} className="hover:bg-white/5">
                      <td className="py-3 px-4 font-medium text-white">{u.full_name}</td>
                      <td className="py-3 px-4 text-xs text-[#D4DCE2]">{u.email}</td>
                      <td className="py-3 px-4 text-xs font-semibold uppercase text-[#16A9E0]">{u.role}</td>
                      <td className="py-3 px-4 text-xs text-[#D4DCE2]">{u.location || '—'}</td>
                      <td className="py-3 px-4 text-xs text-[#D4DCE2] tabular-nums">{formatDate(u.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {section === 'donations' && (
            <div className="glass-card rounded-2xl overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-white/5 border-b border-white/15 text-xs text-[#D4DCE2]">
                  <tr>
                    <th className="py-3 px-4">Receipt</th>
                    <th className="py-3 px-4">Donor</th>
                    <th className="py-3 px-4">Organization</th>
                    <th className="py-3 px-4">Amount</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {data.donations.map((d) => (
                    <tr key={d.id} className="hover:bg-white/5">
                      <td className="py-3 px-4 font-mono text-xs text-[#D4DCE2]">{d.receipt_number || '—'}</td>
                      <td className="py-3 px-4 text-white font-medium">{d.donor_name}</td>
                      <td className="py-3 px-4 text-xs text-[#D4DCE2]">{d.organization_name}</td>
                      <td className="py-3 px-4 font-semibold text-white tabular-nums">{formatInr(d.amount)}</td>
                      <td className="py-3 px-4 text-xs font-semibold text-[#16A9E0]">{d.payment_status}</td>
                      <td className="py-3 px-4 text-right">
                        {d.payment_status === 'Successful' && (
                          <button
                            type="button"
                            onClick={async () => {
                              const res = await apiFetch<{ message: string }>(`/api/admin/donations/${d.id}/refund`, {
                                method: 'PATCH',
                              });
                              setNotice(res.message);
                              loadData();
                            }}
                            className="text-xs font-semibold text-red-300 hover:underline"
                          >
                            Mark Refunded
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {section === 'transactions' && (
            <div className="glass-card rounded-2xl overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-white/5 border-b border-white/15 text-xs text-[#D4DCE2]">
                  <tr>
                    <th className="py-3 px-4">Order ID</th>
                    <th className="py-3 px-4">Payment ID</th>
                    <th className="py-3 px-4">Donor</th>
                    <th className="py-3 px-4">Amount</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {data.transactions.map((t) => (
                    <tr key={t.id} className="hover:bg-white/5">
                      <td className="py-3 px-4 font-mono text-xs text-[#D4DCE2]">{t.gateway_order_id}</td>
                      <td className="py-3 px-4 font-mono text-xs text-[#D4DCE2]">{t.gateway_payment_id || 'Pending'}</td>
                      <td className="py-3 px-4 text-xs text-white font-medium">{t.donor_name}</td>
                      <td className="py-3 px-4 font-semibold text-white tabular-nums">{formatInr(t.amount)}</td>
                      <td className="py-3 px-4 text-xs font-semibold text-[#16A9E0]">{t.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {section === 'volunteers' && (
            <div className="space-y-3">
              {data.volunteerApplications.map((app) => (
                <div key={app.id} className="glass-card rounded-2xl p-4 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold text-[#16A9E0]">{app.organization_name} · {app.opportunity_title}</p>
                    <p className="font-semibold text-white">{app.volunteer_name} ({app.volunteer_email})</p>
                  </div>
                  <span className="text-xs font-semibold text-[#16A9E0]">{app.status}</span>
                </div>
              ))}
            </div>
          )}

          {section === 'messages' && (
            <div className="space-y-3">
              {data.contactMessages.length === 0 ? (
                <div className="p-10 glass-card rounded-2xl text-center text-sm text-[#D4DCE2]">
                  No contact inquiries received yet.
                </div>
              ) : (
                data.contactMessages.map((msg) => (
                  <div key={msg.id} className="glass-card rounded-2xl p-5 space-y-2">
                    <div className="flex items-center justify-between">
                      <h3 className="font-display font-bold text-white">{msg.subject}</h3>
                      <span className="text-xs font-semibold text-amber-300">{msg.status}</span>
                    </div>
                    <p className="text-xs text-[#D4DCE2]/75">
                      From: {msg.name} ({msg.email}{msg.phone ? ` · ${msg.phone}` : ''}) · {formatDate(msg.created_at)}
                    </p>
                    <p className="text-sm text-[#D4DCE2]">{msg.message}</p>
                    <div className="flex gap-2 pt-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/admin/contact-messages/${msg.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ status: 'Resolved' }),
                          });
                          loadData();
                        }}
                        className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl"
                      >
                        Mark Resolved
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {section === 'emails' && (
            <div className="space-y-3">
              <div className="p-4 rounded-2xl glass-card text-xs text-[#D4DCE2]">
                Outbound emails use <strong className="text-white">Resend</strong> or <strong className="text-white">SendGrid</strong> when configured in environment
                secrets, or record in this Sandbox Outbox so receipt PDFs and approval notifications can be verified.
              </div>
              {data.emailLogs.length === 0 ? (
                <div className="p-8 glass-card rounded-2xl text-center text-sm text-[#D4DCE2]">
                  No outbound emails triggered yet. Complete a donation or approve an organization/campaign to see email logs.
                </div>
              ) : (
                data.emailLogs.map((log) => (
                  <div key={log.id} className="glass-card rounded-2xl p-4 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#16A9E0] uppercase">{log.template_type.replace(/_/g, ' ')}</span>
                      <span className="text-[#D4DCE2]">
                        {log.provider} · <strong className="text-white">{log.delivery_status}</strong>
                        {log.has_pdf_attachment ? ' · PDF Attached' : ''}
                      </span>
                    </div>
                    <p className="font-semibold text-sm text-white">{log.subject}</p>
                    <p className="text-xs text-[#D4DCE2]/75">To: {log.recipient_name} ({log.recipient_email})</p>
                    <p className="text-xs text-[#D4DCE2]">{log.preview_text}</p>
                  </div>
                ))
              )}
            </div>
          )}

          {section === 'reports' && (
            <div className="glass-card rounded-2xl p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-white">Platform Financial &amp; Impact Summary</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div className="p-4 rounded-xl bg-white/5 border border-white/15">
                  <p className="text-xs text-[#D4DCE2]">Total Verified Funds Settled</p>
                  <p className="font-display text-2xl font-bold text-[#16A9E0] tabular-nums mt-1">
                    {formatInr(data.stats.totalSuccessfulDonationsInr)}
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-white/5 border border-white/15">
                  <p className="text-xs text-[#D4DCE2]">Verified Organizations</p>
                  <p className="font-display text-2xl font-bold text-white tabular-nums mt-1">
                    {data.stats.approvedOrganizations} / {data.organizations.length}
                  </p>
                </div>
              </div>
            </div>
          )}

          {section === 'settings' && (
            <form onSubmit={handleSaveSettings} className="glass-card rounded-2xl p-6 space-y-4 max-w-lg">
              <h2 className="font-display text-lg font-bold text-white">Platform Settings</h2>
              <div>
                <label className="block text-xs font-semibold text-[#D4DCE2] mb-1">Platform Name</label>
                <input
                  type="text"
                  value={settingsForm.platform_name || ''}
                  onChange={(e) => setSettingsForm({ ...settingsForm, platform_name: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm border border-white/20 rounded-xl bg-[#101820]/80 text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#D4DCE2] mb-1">Support Email</label>
                <input
                  type="email"
                  value={settingsForm.support_email || ''}
                  onChange={(e) => setSettingsForm({ ...settingsForm, support_email: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm border border-white/20 rounded-xl bg-[#101820]/80 text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#D4DCE2] mb-1">Support Phone</label>
                <input
                  type="text"
                  value={settingsForm.support_phone || ''}
                  onChange={(e) => setSettingsForm({ ...settingsForm, support_phone: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm border border-white/20 rounded-xl bg-[#101820]/80 text-white"
                />
              </div>
              <button type="submit" className="px-5 py-2.5 text-sm font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl">
                Save Platform Settings
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
