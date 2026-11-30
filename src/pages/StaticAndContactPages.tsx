import { FormEvent, useState } from 'react';
import { ChevronDown, ChevronUp, HeartHandshake, Mail, MapPin, Phone, ShieldCheck, X } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { AppRoute } from '../types/givehope';
import { ResilientImage } from '../components/ResilientImage';

export function AboutUsPage({ onNavigate }: { onNavigate: (r: AppRoute) => void }) {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center glass-card p-6 sm:p-10 rounded-3xl">
        <div className="lg:col-span-6">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#16A9E0] mb-2">
            About GiveHope – The Helping Hands
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-white text-balance">
            Built for Verifiable Trust Between Donors, Volunteers, and Care Homes
          </h1>
          <p className="mt-4 text-[#D4DCE2] leading-relaxed">
            GiveHope – Helping Hands was created to solve a real problem in grassroots philanthropy: caring families
            want to know their contribution reaches legitimate orphanages, old age homes, and charities, while verified
            community trusts need transparent tools to raise funds and coordinate local volunteers.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigate({ page: 'organizations', initialCategory: 'Orphanages' })}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl transition-colors"
            >
              Explore Orphanages
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'organizations', initialCategory: 'Old Age Homes' })}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl transition-colors"
            >
              Explore Old Age Homes
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'choose-role', intent: 'signup' })}
              className="px-5 py-2.5 text-sm font-semibold text-[#D4DCE2] hover:text-white bg-white/5 hover:bg-white/15 border border-white/15 rounded-xl transition-colors"
            >
              Join GiveHope
            </button>
          </div>
        </div>
        <div className="lg:col-span-6 aspect-[16/9] rounded-2xl overflow-hidden border border-white/20 shadow-xl">
          <ResilientImage
            src="/src/assets/images/org_education_kids_1796002635510.jpg"
            alt="Volunteers supporting school children and community learning programs"
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="p-6 rounded-2xl glass-card">
          <ShieldCheck className="w-6 h-6 text-[#16A9E0] mb-3" aria-hidden="true" />
          <h2 className="font-display text-lg font-bold text-white">Document-First Verification</h2>
          <p className="mt-2 text-sm text-[#D4DCE2] leading-relaxed">
            Organizers submit legal trust/society certificates, authorized representative identity proof, and verified
            organization bank mandates before receiving admin approval.
          </p>
        </div>
        <div className="p-6 rounded-2xl glass-card">
          <HeartHandshake className="w-6 h-6 text-[#16A9E0] mb-3" aria-hidden="true" />
          <h2 className="font-display text-lg font-bold text-white">Direct Bank Settlement Model</h2>
          <p className="mt-2 text-sm text-[#D4DCE2] leading-relaxed">
            Donations are routed exclusively to admin-approved organization bank accounts via verified payment gateway
            orders—never through unverified personal accounts.
          </p>
        </div>
        <div className="p-6 rounded-2xl glass-card">
          <ShieldCheck className="w-6 h-6 text-amber-400 mb-3" aria-hidden="true" />
          <h2 className="font-display text-lg font-bold text-white">Moderated Donor Accountability</h2>
          <p className="mt-2 text-sm text-[#D4DCE2] leading-relaxed">
            Only verified donors who have completed a contribution to an organization can publish reviews, and admins
            moderate feedback to protect community trust.
          </p>
        </div>
      </div>
    </div>
  );
}

const FAQS = [
  {
    q: 'How to donate safely on GiveHope?',
    a: 'Select any admin-verified orphanage, old age home, or active campaign, choose a suggested amount or enter a custom INR amount, review the donation summary showing the verified recipient bank account, and complete checkout through our Razorpay test-mode gateway. Only verified gateway confirmations generate a receipt.',
  },
  {
    q: 'How to register an organization?',
    a: 'Click Sign In / Get Started, choose Organizer, and complete the organization onboarding form. Provide personal details, NGO registration info, bank verification details, legal certificates, and organization photos. Registrations stay Pending until reviewed and approved by our Admin team.',
  },
  {
    q: 'How to become a volunteer?',
    a: 'Open Volunteer from the top navigation, browse opportunities such as Help with Clothes, Donate Books to Orphans, Food Distribution, Childcare Support, Health Camps, or Community Support, and click Apply Now to complete your application.',
  },
  {
    q: 'How does organization verification work?',
    a: 'Admins inspect every organization registration, review uploaded registration certificates, representative ID proofs, and bank verification documents, and can Approve, Reject, or request Additional Documents with detailed notes.',
  },
  {
    q: 'How are donation receipts generated?',
    a: 'Immediately after payment gateway verification succeeds, the backend generates a unique GiveHope receipt number, records the transaction reference, triggers an email notification with a downloadable PDF receipt attached, and makes the PDF available inside your Donor Dashboard.',
  },
];

export function ContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setStatus(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/contact', {
        method: 'POST',
        body: JSON.stringify({ name, email, phone, subject, message }),
      });
      setStatus({ type: 'success', text: res.message });
      setName('');
      setEmail('');
      setPhone('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setStatus({ type: 'error', text: (err as Error).message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="glass-card p-6 sm:p-8 rounded-3xl mb-10 max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-widest text-[#16A9E0]">Support Desk</p>
        <h1 className="mt-1 font-display text-3xl sm:text-4xl font-bold text-white">Contact &amp; Support</h1>
        <p className="mt-2 text-[#D4DCE2]">
          Have questions about orphanages, old age homes, donations, verification, or volunteering? Reach out to our team.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-7">
          <form onSubmit={handleSubmit} className="glass-card p-6 sm:p-8 rounded-2xl space-y-4">
            <h2 className="font-display text-xl font-bold text-white">Send a Message</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#D4DCE2] mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-white/20 rounded-xl bg-white/10 text-white placeholder-[#D4DCE2]/50 focus:outline-none focus:ring-2 focus:ring-[#16A9E0]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#D4DCE2] mb-1">Email Address *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-white/20 rounded-xl bg-white/10 text-white placeholder-[#D4DCE2]/50 focus:outline-none focus:ring-2 focus:ring-[#16A9E0]"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#D4DCE2] mb-1">Phone Number</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-white/20 rounded-xl bg-white/10 text-white placeholder-[#D4DCE2]/50 focus:outline-none focus:ring-2 focus:ring-[#16A9E0]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#D4DCE2] mb-1">Subject *</label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-white/20 rounded-xl bg-white/10 text-white placeholder-[#D4DCE2]/50 focus:outline-none focus:ring-2 focus:ring-[#16A9E0]"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#D4DCE2] mb-1">Message *</label>
              <textarea
                required
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-white/20 rounded-xl bg-white/10 text-white placeholder-[#D4DCE2]/50 focus:outline-none focus:ring-2 focus:ring-[#16A9E0]"
              />
            </div>

            {status && (
              <div
                className={`p-3 rounded-xl text-sm ${
                  status.type === 'success'
                    ? 'bg-[#16A9E0]/20 text-white border border-[#16A9E0]/40'
                    : 'bg-red-500/20 text-red-200 border border-red-400/40'
                }`}
              >
                {status.text}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2.5 text-sm font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl disabled:opacity-50 transition-colors"
            >
              {submitting ? 'Sending...' : 'Submit Message'}
            </button>
          </form>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="glass-card p-6 rounded-2xl space-y-3">
            <h2 className="font-display text-lg font-bold text-white">Direct Support</h2>
            <p className="flex items-center gap-2.5 text-sm text-[#D4DCE2]">
              <Mail className="w-4 h-4 text-[#16A9E0] shrink-0" aria-hidden="true" />
              support@givehope.org
            </p>
            <p className="flex items-center gap-2.5 text-sm text-[#D4DCE2] tabular-nums">
              <Phone className="w-4 h-4 text-[#16A9E0] shrink-0" aria-hidden="true" />
              +91 80 4900 2210 (Mon–Sat, 9 AM – 6 PM IST)
            </p>
            <p className="flex items-start gap-2.5 text-sm text-[#D4DCE2]">
              <MapPin className="w-4 h-4 text-[#16A9E0] shrink-0 mt-0.5" aria-hidden="true" />
              24 Residency Road, Ashok Nagar, Bengaluru 560025
            </p>
          </div>

          <div className="glass-card p-6 rounded-2xl">
            <h2 className="font-display text-lg font-bold text-white mb-4">Frequently Asked Questions</h2>
            <div className="divide-y divide-white/10">
              {FAQS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={item.q} className="py-3 first:pt-0 last:pb-0">
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      className="w-full flex items-center justify-between gap-3 text-left text-sm font-semibold text-white py-1"
                    >
                      <span>{item.q}</span>
                      {isOpen ? (
                        <ChevronUp className="w-4 h-4 text-[#16A9E0] shrink-0" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-[#D4DCE2] shrink-0" />
                      )}
                    </button>
                    {isOpen && <p className="mt-2 text-sm text-[#D4DCE2] leading-relaxed">{item.a}</p>}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function PolicyModal({
  policy,
  onClose,
}: {
  policy: 'terms' | 'privacy' | 'donation' | null;
  onClose: () => void;
}) {
  if (!policy) return null;

  const content = {
    terms: {
      title: 'Terms and Conditions',
      body: 'GiveHope – Helping Hands provides a verification and discovery platform connecting donors, volunteers, and registered charitable organizations. Only admin-approved organizations may host public campaigns or receive donations. Misrepresentation during registration results in immediate rejection or suspension.',
    },
    privacy: {
      title: 'Privacy Policy',
      body: 'Donor contact details are used exclusively for issuing donation receipts, sending verified confirmation emails, and complying with statutory record keeping. GiveHope does not store payment card numbers, CVV codes, or UPI PINs, and donors may choose anonymous public display at checkout.',
    },
    donation: {
      title: 'Donation & Refund Policy',
      body: 'Contributions made through GiveHope are settled toward the verified bank account of the selected approved organization via payment gateway orders. Donations are marked Successful only after verified gateway confirmation. For duplicate charges or technical errors, administrators can review and mark eligible transactions as Refunded.',
    },
  }[policy];

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="bg-[#15202B] text-white rounded-2xl border border-white/20 max-w-lg w-full p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-4 pb-3 border-b border-white/15">
          <h2 className="font-display text-xl font-bold text-white">{content.title}</h2>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/10" aria-label="Close policy">
            <X className="w-5 h-5 text-[#D4DCE2]" />
          </button>
        </div>
        <p className="mt-4 text-sm text-[#D4DCE2] leading-relaxed">{content.body}</p>
        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
