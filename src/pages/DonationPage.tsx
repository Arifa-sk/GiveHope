import { FormEvent, useEffect, useState } from 'react';
import {
  Baby,
  BookOpen,
  CheckCircle2,
  Download,
  GraduationCap,
  HeartHandshake,
  Lock,
  Package,
  ShieldCheck,
  Shirt,
  Stethoscope,
  Umbrella,
  Utensils,
  XCircle,
} from 'lucide-react';
import { apiFetch, downloadDonationReceiptPdf, formatInr } from '../lib/api';
import { AppRoute, Campaign, DonationRecord, OrganizationSummary, User } from '../types/givehope';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

interface DonationPageProps {
  initialOrgId?: number;
  initialCampaignId?: number;
  user: User | null;
  onNavigate: (r: AppRoute) => void;
}

const PRESET_AMOUNTS = [100, 250, 500, 1000];

const DONATION_CATEGORIES = [
  { id: 'Education', label: 'Education', hint: 'School kits & tuition', icon: GraduationCap },
  { id: 'Food & Hunger', label: 'Food & Hunger', hint: 'Warm meals & rations', icon: Utensils },
  { id: 'Healthcare', label: 'Healthcare', hint: 'Medical camps & care', icon: Stethoscope },
  { id: 'Child Welfare', label: 'Child Welfare', hint: 'Orphanages & shelters', icon: Baby },
  { id: 'Women Empowerment', label: 'Women Empowerment', hint: 'Skills & livelihoods', icon: HeartHandshake },
  { id: 'Disaster Relief', label: 'Disaster Relief', hint: 'Emergency response', icon: Umbrella },
  { id: 'Clothes', label: 'Clothes', hint: 'Seasonal clothing kits', icon: Shirt },
  { id: 'Books', label: 'Books', hint: 'Textbooks & libraries', icon: BookOpen },
  { id: 'Other Essentials', label: 'Other Essentials', hint: 'Hygiene & elder care', icon: Package },
];

type PendingOrder = {
  donationId: number;
  orderId: string;
  amount: number;
  amountPaise: number;
  mode: string;
  razorpayKeyId: string;
  sandboxToken: string;
  organization: { name: string; registration_number: string; bank_account_masked: string; bank_name: string };
};

function loadRazorpayCheckoutScript(): Promise<boolean> {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });
}

export function DonationPage({ initialOrgId, initialCampaignId, user, onNavigate }: DonationPageProps) {
  const [orgs, setOrgs] = useState<OrganizationSummary[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('Education');
  const [selectedOrgId, setSelectedOrgId] = useState<number>(initialOrgId || 0);
  const [selectedCampaignId, setSelectedCampaignId] = useState<number>(initialCampaignId || 0);
  const [amount, setAmount] = useState<number>(500);
  const [customAmount, setCustomAmount] = useState<string>('');
  const [donorName, setDonorName] = useState(user?.full_name || '');
  const [donorEmail, setDonorEmail] = useState(user?.email || '');
  const [donorPhone, setDonorPhone] = useState(user?.phone || '');
  const [message, setMessage] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('UPI');

  const [loading, setLoading] = useState(true);
  const [creatingOrder, setCreatingOrder] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState('');

  const [pendingOrder, setPendingOrder] = useState<PendingOrder | null>(null);

  const [completedReceipt, setCompletedReceipt] = useState<{
    donation: DonationRecord;
    receiptAccessToken: string;
    emailStatus?: string;
  } | null>(null);

  useEffect(() => {
    Promise.all([
      apiFetch<{ organizations: OrganizationSummary[] }>('/api/public/organizations'),
      apiFetch<{ campaigns: Campaign[] }>('/api/public/campaigns'),
    ])
      .then(([orgRes, campRes]) => {
        setOrgs(orgRes.organizations);
        setCampaigns(campRes.campaigns);
        if (initialCampaignId) {
          setSelectedCampaignId(initialCampaignId);
          const camp = campRes.campaigns.find((c) => c.id === initialCampaignId);
          if (camp) {
            setSelectedOrgId(camp.organization_id);
          }
        } else if (initialOrgId) {
          setSelectedOrgId(initialOrgId);
        } else if (orgRes.organizations.length > 0) {
          setSelectedOrgId(orgRes.organizations[0].id);
        }
      })
      .finally(() => setLoading(false));
  }, [initialOrgId, initialCampaignId]);

  const activeOrg = orgs.find((o) => o.id === selectedOrgId);
  const orgCampaigns = campaigns.filter((c) => c.organization_id === selectedOrgId);
  const activeCampaign = orgCampaigns.find((c) => c.id === selectedCampaignId);

  const effectiveAmount = customAmount ? Number(customAmount) : amount;

  const handleCategoryPick = (catId: string) => {
    setSelectedCategory(catId);
    const keyword = catId.toLowerCase().split(' ')[0];
    const matchedOrg = orgs.find(
      (o) =>
        o.category.toLowerCase().includes(keyword) ||
        o.description.toLowerCase().includes(keyword) ||
        (catId === 'Child Welfare' && o.category.toLowerCase().includes('orphan')) ||
        (catId === 'Other Essentials' && o.category.toLowerCase().includes('old age'))
    );
    if (matchedOrg && !initialOrgId && !initialCampaignId) {
      setSelectedOrgId(matchedOrg.id);
      setSelectedCampaignId(0);
    }
  };

  const verifyOrderPayment = async (
    order: PendingOrder,
    params: { outcome: 'success' | 'failed'; paymentId?: string; signature?: string }
  ) => {
    setVerifying(true);
    setError('');
    try {
      const res = await apiFetch<{
        status: string;
        donation: DonationRecord;
        receiptAccessToken: string;
        emailDispatch?: { provider: string; status: string };
      }>('/api/donations/verify-payment', {
        method: 'POST',
        body: JSON.stringify({
          donationId: order.donationId,
          orderId: order.orderId,
          paymentId: params.paymentId,
          signature: params.signature,
          sandboxToken: order.sandboxToken,
          outcome: params.outcome,
        }),
      });
      setPendingOrder(null);
      setCompletedReceipt({
        donation: res.donation,
        receiptAccessToken: res.receiptAccessToken,
        emailStatus: res.emailDispatch ? `${res.emailDispatch.status} via ${res.emailDispatch.provider}` : undefined,
      });
    } catch (err) {
      setPendingOrder(null);
      setError((err as Error).message);
    } finally {
      setVerifying(false);
    }
  };

  const handleStartCheckout = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!selectedOrgId) {
      setError('Please select a verified organization.');
      return;
    }
    if (!Number.isFinite(effectiveAmount) || effectiveAmount < 10) {
      setError('Minimum donation amount is ₹10.');
      return;
    }
    setCreatingOrder(true);
    try {
      const noteWithCause = message.trim()
        ? `[${selectedCategory}] ${message.trim()}`
        : `Supporting ${selectedCategory}`;
      const order = await apiFetch<PendingOrder>('/api/donations/create-order', {
        method: 'POST',
        body: JSON.stringify({
          organizationId: selectedOrgId,
          campaignId: selectedCampaignId || null,
          amount: effectiveAmount,
          donorName,
          donorEmail,
          donorPhone,
          message: noteWithCause,
          isAnonymous,
          paymentMethod,
        }),
      });

      if (order.mode === 'razorpay_live_test' && order.razorpayKeyId) {
        const loaded = await loadRazorpayCheckoutScript();
        if (loaded && window.Razorpay) {
          const rzp = new window.Razorpay({
            key: order.razorpayKeyId,
            amount: order.amountPaise,
            currency: 'INR',
            name: 'GiveHope – Helping Hands',
            description: `Donation to ${order.organization.name}`,
            order_id: order.orderId,
            prefill: {
              name: donorName,
              email: donorEmail,
              contact: donorPhone,
            },
            theme: { color: '#16A9E0' },
            handler: (response: { razorpay_payment_id?: string; razorpay_signature?: string }) => {
              void verifyOrderPayment(order, {
                outcome: 'success',
                paymentId: response.razorpay_payment_id,
                signature: response.razorpay_signature,
              });
            },
            modal: {
              ondismiss: () => {
                setError('Razorpay checkout was dismissed before completing payment.');
              },
            },
          });
          rzp.open();
          return;
        }
      }

      setPendingOrder(order);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setCreatingOrder(false);
    }
  };

  const handleGatewayResult = async (outcome: 'success' | 'failed') => {
    if (!pendingOrder) return;
    await verifyOrderPayment(pendingOrder, { outcome });
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-12">
        <div className="h-96 rounded-2xl bg-white/10 animate-pulse" />
      </div>
    );
  }

  if (completedReceipt) {
    const { donation, receiptAccessToken, emailStatus } = completedReceipt;
    return (
      <div className="max-w-xl mx-auto px-4 py-14">
        <div className="glass-card rounded-3xl p-8 text-center">
          <CheckCircle2 className="w-14 h-14 text-[#16A9E0] mx-auto mb-4" aria-hidden="true" />
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">Donation Confirmed</h1>
          <p className="mt-2 text-sm text-[#D4DCE2]">
            Thank you for supporting <strong className="text-white">{donation.organization_name}</strong>. Your payment was
            verified by the gateway.
          </p>

          <div className="mt-6 p-4 rounded-xl bg-white/5 border border-white/15 text-left text-sm space-y-2.5">
            <div className="flex justify-between">
              <span className="text-[#D4DCE2]">Amount Donated</span>
              <span className="font-bold text-white tabular-nums">{formatInr(donation.amount)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#D4DCE2]">Receipt Number</span>
              <span className="font-mono text-xs text-white">{donation.receipt_number}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#D4DCE2]">Transaction Reference</span>
              <span className="font-mono text-xs text-white">{donation.transaction_ref}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#D4DCE2]">Recipient Bank Settlement</span>
              <span className="text-xs text-[#16A9E0] font-medium">{donation.bank_account_masked}</span>
            </div>
            {emailStatus && (
              <div className="flex justify-between">
                <span className="text-[#D4DCE2]">PDF Receipt Email</span>
                <span className="text-xs text-[#D4DCE2]">{emailStatus}</span>
              </div>
            )}
          </div>

          <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
            <button
              type="button"
              onClick={() => downloadDonationReceiptPdf(donation.id, donation.receipt_number, receiptAccessToken)}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              Download PDF Receipt
            </button>
            <button
              type="button"
              onClick={() =>
                onNavigate(user?.role === 'donor' ? { page: 'dashboard-donor' } : { page: 'organizations' })
              }
              className="px-5 py-2.5 text-sm font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl transition-colors"
            >
              {user?.role === 'donor' ? 'Go to Donor Dashboard' : 'Explore More NGOs'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      {/* Header */}
      <div className="glass-card rounded-3xl p-7 sm:p-9 text-center max-w-3xl mx-auto">
        <p className="text-xs font-semibold uppercase tracking-widest text-[#16A9E0]">Transparent Giving</p>
        <h1 className="mt-2 font-display text-3xl sm:text-5xl font-bold text-white">Give a Helping Hand</h1>
        <p className="mt-3 text-base sm:text-lg text-[#D4DCE2]">
          Your kindness can change someone&apos;s life.
        </p>
      </div>

      {/* 9 Donation Categories Grid */}
      <section aria-label="Donation causes" className="glass-card rounded-3xl p-6 sm:p-8">
        <h2 className="font-display text-lg font-bold text-white mb-4">1. Choose a Cause Category</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-9 gap-3">
          {DONATION_CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleCategoryPick(cat.id)}
                className={`p-3.5 rounded-2xl border text-left flex flex-col justify-between gap-2 transition-all ${
                  active
                    ? 'bg-[#16A9E0]/25 border-[#16A9E0] text-white shadow-md ring-1 ring-[#16A9E0]/50'
                    : 'bg-white/5 border-white/15 text-[#D4DCE2] hover:bg-white/15 hover:border-white/30'
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? 'text-[#16A9E0]' : 'text-[#D4DCE2]'}`} aria-hidden="true" />
                <div>
                  <p className="font-display text-xs font-bold leading-snug text-white">{cat.label}</p>
                  <p className="text-[11px] text-[#D4DCE2]/80 mt-0.5 leading-tight">{cat.hint}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <form onSubmit={handleStartCheckout} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 glass-card rounded-2xl p-6 sm:p-8 space-y-6">
          {/* Recipient Selection */}
          <div className="space-y-4">
            <h2 className="font-display text-lg font-bold text-white">2. Select Verified Organization &amp; Campaign</h2>
            <div>
              <label className="block text-xs font-semibold text-[#D4DCE2] mb-1">Verified Organization *</label>
              <select
                value={selectedOrgId}
                onChange={(e) => {
                  setSelectedOrgId(Number(e.target.value));
                  setSelectedCampaignId(0);
                }}
                className="w-full px-3.5 py-2.5 text-sm border border-white/20 rounded-xl bg-[#15202B] text-white focus:outline-none focus:ring-2 focus:ring-[#16A9E0]"
              >
                {orgs.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name} ({o.city} · {o.category})
                  </option>
                ))}
              </select>
            </div>

            {orgCampaigns.length > 0 && (
              <div>
                <label className="block text-xs font-semibold text-[#D4DCE2] mb-1">
                  Campaign (Optional — or donate to organization&apos;s general fund)
                </label>
                <select
                  value={selectedCampaignId}
                  onChange={(e) => setSelectedCampaignId(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 text-sm border border-white/20 rounded-xl bg-[#15202B] text-white focus:outline-none focus:ring-2 focus:ring-[#16A9E0]"
                >
                  <option value={0}>General Organization Fund</option>
                  {orgCampaigns.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {activeOrg && (
              <p className="text-xs text-[#D4DCE2] bg-white/5 p-3.5 rounded-xl border border-white/15">
                <strong className="text-white">{activeCampaign ? activeCampaign.title : activeOrg.name}:</strong>{' '}
                {activeCampaign ? activeCampaign.description : activeOrg.description}
              </p>
            )}
          </div>

          {/* Amount */}
          <div className="space-y-3">
            <h2 className="font-display text-lg font-bold text-white">3. Select Donation Amount (INR)</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {PRESET_AMOUNTS.map((val) => {
                const selected = !customAmount && amount === val;
                return (
                  <button
                    key={val}
                    type="button"
                    onClick={() => {
                      setAmount(val);
                      setCustomAmount('');
                    }}
                    className={`py-2.5 text-sm font-semibold rounded-xl border tabular-nums transition-colors ${
                      selected
                        ? 'bg-[#16A9E0] text-white border-[#16A9E0]'
                        : 'bg-white/10 text-white border-white/20 hover:bg-white/20'
                    }`}
                  >
                    ₹{val.toLocaleString('en-IN')}
                  </button>
                );
              })}
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#D4DCE2] mb-1">Or Enter Custom Amount (₹)</label>
              <input
                type="number"
                min={10}
                max={5000000}
                value={customAmount}
                onChange={(e) => setCustomAmount(e.target.value)}
                placeholder="e.g., 2500"
                className="w-full px-3.5 py-2.5 text-sm border border-white/20 rounded-xl bg-[#101820]/80 text-white placeholder-[#D4DCE2]/50 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#16A9E0]"
              />
            </div>
          </div>

          {/* Donor Details */}
          <div className="space-y-4">
            <h2 className="font-display text-lg font-bold text-white">4. Donor Information</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#D4DCE2] mb-1">Donor Name *</label>
                <input
                  type="text"
                  required
                  value={donorName}
                  onChange={(e) => setDonorName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-white/20 rounded-xl bg-[#101820]/80 text-white placeholder-[#D4DCE2]/50 focus:outline-none focus:ring-2 focus:ring-[#16A9E0]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#D4DCE2] mb-1">Email (for PDF Receipt) *</label>
                <input
                  type="email"
                  required
                  value={donorEmail}
                  onChange={(e) => setDonorEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-white/20 rounded-xl bg-[#101820]/80 text-white placeholder-[#D4DCE2]/50 focus:outline-none focus:ring-2 focus:ring-[#16A9E0]"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#D4DCE2] mb-1">Phone Number *</label>
                <input
                  type="tel"
                  required
                  value={donorPhone}
                  onChange={(e) => setDonorPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-white/20 rounded-xl bg-[#101820]/80 text-white placeholder-[#D4DCE2]/50 focus:outline-none focus:ring-2 focus:ring-[#16A9E0]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#D4DCE2] mb-1">Preferred Payment Method</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-white/20 rounded-xl bg-[#15202B] text-white focus:outline-none focus:ring-2 focus:ring-[#16A9E0]"
                >
                  <option value="UPI">UPI (via Razorpay Gateway)</option>
                  <option value="Card">Debit / Credit Card (via Razorpay Gateway)</option>
                  <option value="NetBanking">NetBanking (via Razorpay Gateway)</option>
                  <option value="Wallet">Digital Wallet (via Razorpay Gateway)</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#D4DCE2] mb-1">Message of Support (Optional)</label>
              <input
                type="text"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Write an encouraging note..."
                className="w-full px-3.5 py-2.5 text-sm border border-white/20 rounded-xl bg-[#101820]/80 text-white placeholder-[#D4DCE2]/50 focus:outline-none focus:ring-2 focus:ring-[#16A9E0]"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-[#D4DCE2] cursor-pointer">
              <input
                type="checkbox"
                checked={isAnonymous}
                onChange={(e) => setIsAnonymous(e.target.checked)}
                className="rounded border-white/30 bg-[#101820] text-[#16A9E0] focus:ring-[#16A9E0]"
              />
              Display my contribution publicly as &ldquo;Anonymous Supporter&rdquo; (your private receipt will still carry your name)
            </label>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-500/20 border border-red-400/40 text-xs text-red-200">{error}</div>
          )}
        </div>

        {/* Summary Card */}
        <aside className="lg:col-span-5 glass-card rounded-2xl p-6 sm:p-8 space-y-5 lg:sticky lg:top-24">
          <h2 className="font-display text-lg font-bold text-white">Donation Summary</h2>

          <div className="space-y-3 text-sm border-y border-white/15 py-4">
            <div className="flex justify-between gap-2">
              <span className="text-[#D4DCE2]">Cause Focus</span>
              <span className="font-semibold text-[#16A9E0] text-right">{selectedCategory}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#D4DCE2]">Recipient NGO</span>
              <span className="font-semibold text-white text-right">{activeOrg?.name || '—'}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#D4DCE2]">Allocation</span>
              <span className="text-white text-right">
                {activeCampaign ? activeCampaign.title : 'General Fund'}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#D4DCE2]">Payment Method</span>
              <span className="text-white">{paymentMethod}</span>
            </div>
            <div className="flex justify-between gap-2 pt-2 border-t border-white/15">
              <span className="font-semibold text-white">Total Contribution</span>
              <span className="font-display text-2xl font-bold text-[#16A9E0] tabular-nums">
                {formatInr(Number.isFinite(effectiveAmount) ? effectiveAmount : 0)}
              </span>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#16A9E0]/15 border border-[#16A9E0]/30 text-xs text-[#D4DCE2] space-y-1.5">
            <p className="font-semibold text-white flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#16A9E0] shrink-0" aria-hidden="true" />
              Transparent NGO Bank Settlement
            </p>
            <p>
              Funds are routed via Razorpay Test Mode toward the verified organization bank account. GiveHope never
              collects or stores card numbers, CVV, or UPI PINs.
            </p>
          </div>

          <button
            type="submit"
            disabled={creatingOrder}
            className="w-full py-3.5 text-sm font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl inline-flex items-center justify-center gap-2 disabled:opacity-50 shadow-lg transition-colors"
          >
            <Lock className="w-4 h-4" aria-hidden="true" />
            {creatingOrder ? 'Creating Gateway Order...' : 'Proceed to Razorpay Test Checkout'}
          </button>
        </aside>
      </form>

      {/* Razorpay Test Mode Gateway Verification Modal */}
      {pendingOrder && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-[#15202B] text-white rounded-2xl border border-white/20 max-w-md w-full overflow-hidden shadow-2xl">
            <div className="bg-[#101820] text-white p-5 border-b border-white/15">
              <div className="flex items-center justify-between">
                <span className="font-display text-base font-bold">Razorpay Test Mode Gateway</span>
                <span className="font-mono text-xs text-[#16A9E0]">{pendingOrder.orderId}</span>
              </div>
              <p className="mt-1 text-xs text-[#D4DCE2]">
                Paying to {pendingOrder.organization.name} ({pendingOrder.organization.bank_account_masked})
              </p>
              <p className="mt-3 font-display text-2xl font-bold tabular-nums">{formatInr(pendingOrder.amount)}</p>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-xs text-[#D4DCE2] leading-relaxed">
                This test gateway verifies cryptographic order confirmation without collecting real card numbers or UPI
                PINs. Donations are marked <strong className="text-white">Successful</strong> only after verified gateway
                confirmation.
              </p>

              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={verifying}
                  onClick={() => handleGatewayResult('success')}
                  className="w-full py-2.5 text-sm font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl inline-flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  {verifying ? 'Verifying Signature...' : 'Authorize & Confirm Payment (Test Success)'}
                </button>
                <button
                  type="button"
                  disabled={verifying}
                  onClick={() => handleGatewayResult('failed')}
                  className="w-full py-2.5 text-sm font-semibold text-red-200 bg-red-500/20 hover:bg-red-500/30 border border-red-400/40 rounded-xl inline-flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <XCircle className="w-4 h-4" aria-hidden="true" />
                  Cancel / Simulate Payment Failure
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
