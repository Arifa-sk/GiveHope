import { useEffect, useState } from 'react';
import {
  ArrowRight,
  ChevronRight,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { apiFetch, formatInr } from '../lib/api';
import { AppRoute } from '../types/givehope';
import { FEATURE_TOPICS_ORDER, FEATURE_TOPIC_DETAILS } from './FeatureDetailPage';

interface OverviewResponse {
  stats: {
    organizationsSupported: number;
    donationsReceivedInr: number;
    donationTransactions: number;
    volunteersRegistered: number;
    activeCampaigns: number;
    estimatedPeopleHelped: number;
    isDemoData: boolean;
  };
}

interface HomePageProps {
  onNavigate: (r: AppRoute) => void;
}

export function HomePage({ onNavigate }: HomePageProps) {
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    apiFetch<OverviewResponse>('/api/public/overview')
      .then((res) => {
        if (active) setData(res);
      })
      .catch(() => {
        // Non-blocking fallback
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const scrollToDetails = () => {
    const el = document.getElementById('about-how-it-works');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div>
      {/* 1. Cinematic Full-Screen Hero Section (shares the continuous full-page background) */}
      <section className="relative min-h-[calc(100vh-4rem)] flex items-center justify-center">
        <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center animate-fade-up">
          <p className="text-sm sm:text-base font-medium tracking-widest uppercase text-[#7DD3FC] drop-shadow-sm">
            Welcome to
          </p>
          <h1
            className="mt-2 font-display font-extrabold tracking-tight text-white text-balance drop-shadow-[0_4px_20px_rgba(0,0,0,0.65)]"
            style={{ fontSize: 'clamp(2.6rem, 6vw, 4.75rem)', lineHeight: 1.06 }}
          >
            GiveHope
            <span className="block text-2xl sm:text-4xl font-semibold text-[#E2E8F0] mt-2">
              The Helping Hands
            </span>
          </h1>

          <p className="mt-6 text-base sm:text-xl text-[#E2E8F0] leading-relaxed max-w-2xl mx-auto drop-shadow-[0_2px_10px_rgba(0,0,0,0.6)]">
            &ldquo;Together, we can make a difference. Every small act of kindness creates a brighter future.&rdquo;
          </p>

          <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => onNavigate({ page: 'choose-role', intent: 'signin' })}
              className="px-8 py-3.5 text-sm sm:text-base font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl shadow-lg inline-flex items-center gap-2 whitespace-nowrap"
            >
              Get Started
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={scrollToDetails}
              className="px-8 py-3.5 text-sm sm:text-base font-semibold text-white bg-transparent hover:bg-white/10 backdrop-blur-sm border border-white/40 hover:border-white/75 rounded-xl whitespace-nowrap"
            >
              Learn More
            </button>
          </div>

          <div className="mt-10 pt-6 border-t border-white/20 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs sm:text-sm text-[#E2E8F0]/90">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#7DD3FC]" aria-hidden="true" />
              Document-Verified NGOs
            </span>
            <span aria-hidden="true">·</span>
            <span>Razorpay Test Checkout</span>
            <span aria-hidden="true">·</span>
            <span>Instant PDF Receipts</span>
          </div>
        </div>
      </section>

      {/* 2. Learn More Details: 7 Core Programs & Services */}
      <section
        id="about-how-it-works"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-18 space-y-12"
      >
        <div className="text-center max-w-3xl mx-auto space-y-3">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#7DD3FC]">
            What GiveHope – The Helping Hands Does
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-white text-balance drop-shadow-[0_2px_12px_rgba(0,0,0,0.6)]">
            How You Can Help &amp; Connect Safely
          </h2>
          <p className="text-sm sm:text-base text-[#E2E8F0] leading-relaxed">
            Explore every pillar of GiveHope below. Select any topic or open Learn More to view its complete guide.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {FEATURE_TOPICS_ORDER.map((topicId, index) => {
            const topic = FEATURE_TOPIC_DETAILS[topicId];
            const Icon = topic.icon;
            const isLastFeature = index === FEATURE_TOPICS_ORDER.length - 1;

            return (
              <article
                key={topic.id}
                className={`rounded-3xl p-6 sm:p-7 flex flex-col justify-between gap-5 bg-[#101820]/30 hover:bg-[#101820]/42 backdrop-blur-md border border-white/20 hover:border-white/40 transition-all shadow-lg ${
                  isLastFeature ? 'md:col-span-2 lg:col-span-3' : ''
                }`}
              >
                <div className={isLastFeature ? 'flex flex-col lg:flex-row lg:items-end lg:justify-between gap-5' : 'space-y-4'}>
                  <div className={isLastFeature ? 'space-y-3 max-w-3xl' : 'space-y-4'}>
                    <button
                      type="button"
                      onClick={() => onNavigate({ page: 'feature-detail', topic: topic.id })}
                      className="inline-flex items-center gap-2.5 px-4 py-2 rounded-xl bg-transparent hover:bg-white/10 border border-white/25 hover:border-white/55 text-white font-display font-bold text-base sm:text-lg text-left transition-all"
                    >
                      <Icon className="w-5 h-5 text-white shrink-0" aria-hidden="true" />
                      <span>{topic.title}</span>
                    </button>

                    <p className="text-sm sm:text-base text-[#E2E8F0]/90 leading-relaxed">
                      {topic.summary}
                    </p>
                  </div>

                  {isLastFeature && (
                    <button
                      type="button"
                      onClick={() => onNavigate({ page: 'feature-detail', topic: topic.id })}
                      className="inline-flex items-center gap-1 text-xs sm:text-sm font-medium text-[#7DD3FC] hover:text-[#BAE6FD] hover:underline underline-offset-4 bg-transparent p-0 border-0 self-start lg:self-end shrink-0 transition-colors"
                    >
                      <span>Learn more</span>
                      <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>

                {!isLastFeature && (
                  <button
                    type="button"
                    onClick={() => onNavigate({ page: 'feature-detail', topic: topic.id })}
                    className="inline-flex items-center gap-1 text-xs sm:text-sm font-medium text-[#7DD3FC] hover:text-[#BAE6FD] hover:underline underline-offset-4 bg-transparent p-0 border-0 self-start transition-colors"
                  >
                    <span>Learn more</span>
                    <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </article>
            );
          })}
        </div>

        {/* Live Community Impact Strip */}
        <div className="rounded-3xl p-6 sm:p-8 space-y-5 bg-[#101820]/30 backdrop-blur-md border border-white/20 shadow-lg">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h3 className="font-display text-lg sm:text-xl font-bold text-white">
              Live Community Impact Overview
            </h3>
            <span className="text-xs text-[#D4DCE2]/80">Demo Dataset · Verified platform totals</span>
          </div>

          {loading ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-24 rounded-2xl bg-white/10 animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-5 rounded-2xl bg-transparent border border-white/20">
                <p className="text-xs font-medium text-[#D4DCE2]">Organizations Supported</p>
                <p className="mt-2 font-display text-2xl sm:text-3xl font-bold text-white tabular-nums">
                  {data?.stats.organizationsSupported ?? 0}
                </p>
                <p className="mt-1 text-xs text-[#7DD3FC]">Admin-verified NGOs</p>
              </div>
              <div className="p-5 rounded-2xl bg-transparent border border-white/20">
                <p className="text-xs font-medium text-[#D4DCE2]">Donations Received</p>
                <p className="mt-2 font-display text-2xl sm:text-3xl font-bold text-[#7DD3FC] tabular-nums">
                  {formatInr(data?.stats.donationsReceivedInr ?? 0)}
                </p>
                <p className="mt-1 text-xs text-[#D4DCE2]/85 tabular-nums">
                  Across {data?.stats.donationTransactions ?? 0} verified gifts
                </p>
              </div>
              <div className="p-5 rounded-2xl bg-transparent border border-white/20">
                <p className="text-xs font-medium text-[#D4DCE2]">Volunteers Registered</p>
                <p className="mt-2 font-display text-2xl sm:text-3xl font-bold text-white tabular-nums">
                  {data?.stats.volunteersRegistered ?? 0}
                </p>
                <p className="mt-1 text-xs text-[#D4DCE2]/85">Active helping hands</p>
              </div>
              <div className="p-5 rounded-2xl bg-transparent border border-white/20">
                <p className="text-xs font-medium text-[#D4DCE2]">Estimated People Helped</p>
                <p className="mt-2 font-display text-2xl sm:text-3xl font-bold text-amber-300 tabular-nums">
                  {(data?.stats.estimatedPeopleHelped ?? 0).toLocaleString('en-IN')}+
                </p>
                <p className="mt-1 text-xs text-[#D4DCE2]/85">Community lives reached</p>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 3. Ready to Make a Difference? Join Sahayam Today CTA */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-14">
        <div className="rounded-3xl p-8 sm:p-12 text-center space-y-6 bg-[#101820]/30 backdrop-blur-md border border-white/20 shadow-lg">
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-white text-balance">
            Ready to Make a Difference?
          </h2>
          <p className="text-base sm:text-lg text-[#E2E8F0] max-w-2xl mx-auto leading-relaxed">
            Become a donor, student volunteer, or verified care home organizer and bring reliable help where it matters most.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => onNavigate({ page: 'choose-role', intent: 'signup' })}
              className="px-8 py-3.5 text-sm sm:text-base font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl shadow-lg inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              Join Sahayam Today
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      {/* 4. Contact Us Section (Non-Opening Transparent Display Boxes) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12">
        <div className="rounded-3xl p-8 sm:p-10 space-y-6 bg-[#101820]/30 backdrop-blur-md border border-white/20 shadow-lg">
          <div className="text-center max-w-xl mx-auto space-y-2">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
              Contact Us
            </h2>
            <p className="text-sm text-[#E2E8F0]">
              Direct desk details for GiveHope – Helping Hands support and verification inquiries.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
            <div
              role="group"
              aria-label="Contact Email"
              className="bg-transparent border border-white/25 rounded-2xl px-5 py-4 flex items-center gap-4 text-left cursor-default select-text"
            >
              <div className="w-11 h-11 rounded-xl bg-transparent border border-white/25 flex items-center justify-center text-white shrink-0">
                <Mail className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#D4DCE2]/85">
                  Email
                </p>
                <p className="mt-0.5 text-sm sm:text-base font-semibold text-white truncate">
                  support@givehope.org
                </p>
              </div>
            </div>

            <div
              role="group"
              aria-label="Contact Phone"
              className="bg-transparent border border-white/25 rounded-2xl px-5 py-4 flex items-center gap-4 text-left cursor-default select-text"
            >
              <div className="w-11 h-11 rounded-xl bg-transparent border border-white/25 flex items-center justify-center text-white shrink-0">
                <Phone className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#D4DCE2]/85">
                  Phone
                </p>
                <p className="mt-0.5 text-sm sm:text-base font-semibold text-white tabular-nums">
                  +91 80 4900 2210
                </p>
              </div>
            </div>

            <div
              role="group"
              aria-label="Office Location"
              className="bg-transparent border border-white/25 rounded-2xl px-5 py-4 flex items-center gap-4 text-left cursor-default select-text"
            >
              <div className="w-11 h-11 rounded-xl bg-transparent border border-white/25 flex items-center justify-center text-white shrink-0">
                <MapPin className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#D4DCE2]/85">
                  Location
                </p>
                <p className="mt-0.5 text-sm sm:text-base font-semibold text-white">
                  24 Residency Road, Ashok Nagar, Bengaluru 560025
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
