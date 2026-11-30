import { FormEvent, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Calendar,
  CheckCircle2,
  Clock,
  Globe,
  Loader2,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Star,
  Users,
} from 'lucide-react';
import { apiFetch, formatDate, formatInr } from '../lib/api';
import {
  AppRoute,
  Campaign,
  OrganizationSummary,
  Review,
  User,
  VolunteerApplicationDraft,
  VolunteerOpportunity,
} from '../types/givehope';
import { ResilientImage } from '../components/ResilientImage';
import { SearchAutocomplete, SearchSuggestion } from '../components/SearchAutocomplete';

function getOpportunityVisual(title: string): {
  image: string;
  roleLabel: string;
  choices: string[];
  checklist: string[];
} {
  const lower = title.toLowerCase();
  if (lower.includes('cloth')) {
    return {
      image: '/src/assets/images/hero_helping_hands_1796002634481.jpg',
      roleLabel: 'Preferred Clothing Drive Task',
      choices: [
        'Garment Sorting & Sizing',
        'Clean Packaging & Labeling',
        'Door-to-Door Winter Coat Distribution',
        'Donation Drop-off Counter',
      ],
      checklist: [
        'Sort seasonal clothes by age and gender sizes',
        'Check fabric quality and pack hygiene-sealed bundles',
        'Assist families during weekend distribution hours',
      ],
    };
  }
  if (lower.includes('book') || lower.includes('orphan')) {
    return {
      image: '/src/assets/images/org_education_kids_1796002635510.jpg',
      roleLabel: 'Library & Mentoring Role',
      choices: [
        'Book Cataloging & Age Tagging',
        'Reading & Storytelling Circle',
        'School Workbook Kit Assembly',
        'Homework Mentoring Support',
      ],
      checklist: [
        'Organize donated textbooks and storybooks by grade',
        'Lead interactive reading sessions with children',
        'Assemble notebook & stationery bundles for orphanage classrooms',
      ],
    };
  }
  if (lower.includes('food')) {
    return {
      image: '/src/assets/images/org_food_relief_1796002636095.jpg',
      roleLabel: 'Kitchen & Meal Drive Role',
      choices: [
        'Hot Meal Packing & Hygiene Prep',
        'Community Kitchen Serving',
        'Ration Kit Assembly',
        'Van Route Meal Delivery',
      ],
      checklist: [
        'Follow food safety and glove hygiene protocols',
        'Pack fresh nutritious meal boxes for community elders & families',
        'Coordinate respectful distribution across neighborhood hubs',
      ],
    };
  }
  if (lower.includes('child')) {
    return {
      image: '/src/assets/images/org_education_kids_1796002635510.jpg',
      roleLabel: 'Childcare Activity Focus',
      choices: [
        'Early Learning & Art Workshops',
        'Outdoor Play & Team Games',
        'After-School Reading Support',
        'Mealtime & Caregiver Assistance',
      ],
      checklist: [
        'Create a warm, encouraging environment alongside center caregivers',
        'Run structured creative or learning activities',
        'Support attendance and child safety guidelines at all times',
      ],
    };
  }
  if (lower.includes('health') || lower.includes('medical')) {
    return {
      image: '/src/assets/images/campaign_medical_camp_1796002636618.jpg',
      roleLabel: 'Medical Camp Support Station',
      choices: [
        'Patient Registration & Queue Guidance',
        'Vitals Screening Support (Trained)',
        'Pharmacy & Medicine Kit Counter',
        'Health Awareness Pamphlet Outreach',
      ],
      checklist: [
        'Welcome senior citizens and families smoothly at registration',
        'Coordinate patient flow between doctors and pharmacy desks',
        'Ensure elderly patients receive seated priority assistance',
      ],
    };
  }
  return {
    image: '/src/assets/images/org_elderly_care_1796002634863.jpg',
    roleLabel: 'Community Support Focus',
    choices: [
      'Senior Care & Companionship Visits',
      'Clean Water & Sanitation Awareness',
      'Essential Supply Logistics',
      'Community Event Coordination',
    ],
    checklist: [
      'Collaborate with local NGO coordinators on priority field needs',
      'Deliver essential kits and check in on vulnerable households',
      'Log attendance and impact notes after each shift',
    ],
  };
}

interface OrganizationsDirectoryProps {
  initialCategory?: string;
  initialSearch?: string;
  onCategoryChange?: (category: string | undefined) => void;
  onNavigate: (r: AppRoute) => void;
}

export function OrganizationsDirectoryPage({
  initialCategory,
  initialSearch,
  onCategoryChange,
  onNavigate,
}: OrganizationsDirectoryProps) {
  const [orgs, setOrgs] = useState<OrganizationSummary[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [locations, setLocations] = useState<string[]>([]);
  const [search, setSearch] = useState(initialSearch || '');
  const [category, setCategory] = useState(initialCategory || 'All');
  const [location, setLocation] = useState('all');
  const [sort, setSort] = useState('funded');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setCategory(initialCategory || 'All');
    setSearch(initialSearch || '');
  }, [initialCategory, initialSearch]);

  const handleSetCategory = (nextCat: string) => {
    setCategory(nextCat);
    onCategoryChange?.(nextCat === 'All' ? undefined : nextCat);
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (category !== 'All') params.set('category', category);
    if (location !== 'all') params.set('location', location);
    params.set('sort', sort);

    apiFetch<{ organizations: OrganizationSummary[]; categories: string[]; locations: string[] }>(
      `/api/public/organizations?${params.toString()}`
    )
      .then((res) => {
        if (active) {
          setOrgs(res.organizations);
          setCategories(res.categories);
          setLocations(res.locations);
          setError('');
        }
      })
      .catch((err: Error) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [search, category, location, sort]);

  const isOrphanagesView = category === 'Orphanages';
  const isOldAgeView = category === 'Old Age Homes';

  const headerEyebrow = isOrphanagesView
    ? 'Verified Children Homes'
    : isOldAgeView
    ? 'Verified Senior Care Homes'
    : 'Trusted Partners';
  const headerTitle = isOrphanagesView
    ? 'Orphanages & Children Homes'
    : isOldAgeView
    ? 'Old Age Homes & Senior Care'
    : 'Verified Organizations';
  const headerSubtitle = isOrphanagesView
    ? 'Discover verified orphanages and residential children homes offering nutritious daily meals, schooling, and warm family care.'
    : isOldAgeView
    ? 'Find verified old age homes and senior sanctuaries dedicated to respectful elder care, nursing support, and companionship.'
    : 'Every organization listed here is approved by our verification team after legal registration and bank review.';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="glass-card rounded-3xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#16A9E0]">{headerEyebrow}</p>
          <h1 className="mt-1 font-display text-3xl sm:text-4xl font-bold text-white">{headerTitle}</h1>
          <p className="mt-2 text-sm sm:text-base text-[#D4DCE2] max-w-2xl">{headerSubtitle}</p>

          {/* Segmented Directory Switcher */}
          <div className="mt-4 inline-flex flex-wrap items-center gap-1.5 p-1 bg-white/10 rounded-xl border border-white/15">
            {[
              { id: 'All', label: 'All Verified Causes' },
              { id: 'Orphanages', label: 'Orphanages' },
              { id: 'Old Age Homes', label: 'Old Age Homes' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSetCategory(tab.id)}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  category === tab.id
                    ? 'bg-[#16A9E0] text-white shadow-sm'
                    : 'text-[#D4DCE2] hover:text-white hover:bg-white/10'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate({ page: 'auth-organizer', mode: 'register' })}
          className="px-4 py-2.5 text-xs font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl whitespace-nowrap shrink-0 self-start lg:self-end transition-colors"
        >
          Register Your Organization
        </button>
      </div>

      {/* Filters */}
      <div className="glass-card p-4 rounded-2xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-8">
        <SearchAutocomplete
          scope="organizations"
          value={search}
          onChange={setSearch}
          onSelectSuggestion={(item: SearchSuggestion) => {
            if (item.kind === 'category') {
              handleSetCategory(item.category);
              setSearch('');
            } else if (item.kind === 'organization' && item.entityId) {
              onNavigate({ page: 'org-detail', orgId: item.entityId });
            } else {
              setSearch(item.label);
            }
          }}
          placeholder={
            isOrphanagesView
              ? 'Search orphanages by name or city...'
              : isOldAgeView
              ? 'Search old age homes by name or city...'
              : 'Search NGO, city, or cause...'
          }
          ariaLabel="Search verified organizations"
        />
        <select
          value={category}
          onChange={(e) => handleSetCategory(e.target.value)}
          aria-label="Filter by cause category"
          className="w-full px-3 py-2.5 text-sm border border-white/20 rounded-xl bg-[#15202B] text-white focus:outline-none focus:ring-2 focus:ring-[#16A9E0]"
        >
          <option value="All">All Causes</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
        <select
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          aria-label="Filter by location"
          className="w-full px-3 py-2.5 text-sm border border-white/20 rounded-xl bg-[#15202B] text-white focus:outline-none focus:ring-2 focus:ring-[#16A9E0]"
        >
          <option value="all">All Locations</option>
          {locations.map((loc) => (
            <option key={loc} value={loc.toLowerCase()}>
              {loc}
            </option>
          ))}
        </select>
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          aria-label="Sort organizations"
          className="w-full px-3 py-2.5 text-sm border border-white/20 rounded-xl bg-[#15202B] text-white focus:outline-none focus:ring-2 focus:ring-[#16A9E0]"
        >
          <option value="funded">Sort: Most Funded</option>
          <option value="rated">Sort: Highest Rated</option>
          <option value="newest">Sort: Recently Verified</option>
          <option value="name">Sort: Name (A–Z)</option>
        </select>
      </div>

      {error && (
        <div className="mb-6 p-4 rounded-xl border border-red-400/40 bg-red-500/20 text-sm text-red-200">{error}</div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-96 rounded-2xl bg-white/10 animate-pulse" />
          ))}
        </div>
      ) : orgs.length === 0 ? (
        <div className="glass-card p-12 rounded-2xl text-center">
          <p className="font-display text-lg font-semibold text-white">No matching organizations found</p>
          <p className="mt-1 text-sm text-[#D4DCE2]">Try clearing your search or selecting another cause filter.</p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              handleSetCategory('All');
              setLocation('all');
            }}
            className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {orgs.map((org) => (
            <article key={org.id} className="glass-card glass-card-hover rounded-2xl overflow-hidden flex flex-col">
              <div className="aspect-[4/3] bg-[#15202B]">
                <ResilientImage
                  src={org.cover_url || org.logo_url}
                  alt={org.name}
                  className="w-full h-full object-cover"
                  fallbackTitle={org.name}
                />
              </div>
              <div className="p-5 flex-1 flex flex-col">
                <div className="flex items-center justify-between gap-2 text-xs text-[#D4DCE2]">
                  <span className="truncate">
                    {org.city}, {org.state} · {org.category}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#16A9E0] font-semibold whitespace-nowrap shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Verified
                  </span>
                </div>
                <h2 className="mt-2 font-display text-lg font-bold text-white">{org.name}</h2>
                <p className="mt-2 text-sm text-[#D4DCE2] line-clamp-3 flex-1">{org.description}</p>
                <div className="mt-4 pt-3 border-t border-white/15 flex items-center justify-between text-xs text-[#D4DCE2]">
                  <span className="font-semibold text-white tabular-nums">{formatInr(org.total_raised)} raised</span>
                  {org.review_count > 0 ? (
                    <span className="inline-flex items-center gap-1 text-white tabular-nums">
                      <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" aria-hidden="true" />
                      {org.avg_rating} ({org.review_count} {org.review_count === 1 ? 'review' : 'reviews'})
                    </span>
                  ) : (
                    <span>{org.active_campaigns_count || 0} active campaigns</span>
                  )}
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => onNavigate({ page: 'org-detail', orgId: org.id })}
                    className="px-3 py-2 text-xs font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl transition-colors"
                  >
                    View Details
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate({ page: 'donate', orgId: org.id })}
                    className="px-3 py-2 text-xs font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl transition-colors"
                  >
                    Donate
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

interface OrganizationDetailPageProps {
  orgId: number;
  user: User | null;
  onNavigate: (r: AppRoute) => void;
}

interface OrgDetailPayload {
  organization: OrganizationSummary;
  campaigns: Campaign[];
  opportunities: VolunteerOpportunity[];
  reviews: Review[];
  recentDonations: Array<{ id: number; amount: number; display_name: string; message: string; created_at: string }>;
  canReview: boolean;
  myReview?: Review | null;
}

export function OrganizationDetailPage({ orgId, user, onNavigate }: OrganizationDetailPageProps) {
  const [data, setData] = useState<OrgDetailPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [savedNotice, setSavedNotice] = useState('');

  const [rating, setRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewFeedback, setReviewFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadDetail = () => {
    setLoading(true);
    apiFetch<OrgDetailPayload>(`/api/public/organizations/${orgId}`)
      .then((res) => {
        setData(res);
        if (res.myReview) {
          setRating(res.myReview.rating);
          setReviewTitle(res.myReview.title);
          setReviewComment(res.myReview.comment);
        }
        setError('');
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadDetail();
  }, [orgId, user?.id]);

  const handleToggleSave = async () => {
    if (!user || user.role !== 'donor') {
      onNavigate({ page: 'auth-donor', mode: 'signin' });
      return;
    }
    try {
      const res = await apiFetch<{ saved: boolean }>(`/api/donor/saved-organizations/${orgId}`, { method: 'POST' });
      setSavedNotice(res.saved ? 'Saved to your Donor Dashboard.' : 'Removed from saved organizations.');
    } catch (err) {
      setSavedNotice((err as Error).message);
    }
  };

  const handleReviewSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setReviewFeedback(null);
    setReviewSubmitting(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/reviews', {
        method: 'POST',
        body: JSON.stringify({
          organizationId: orgId,
          rating,
          title: reviewTitle,
          comment: reviewComment,
        }),
      });
      setReviewFeedback({ type: 'success', text: res.message });
      loadDetail();
    } catch (err) {
      setReviewFeedback({ type: 'error', text: (err as Error).message });
    } finally {
      setReviewSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">
        <div className="h-64 rounded-2xl bg-white/10 animate-pulse" />
        <div className="h-40 rounded-2xl bg-white/10 animate-pulse" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <div className="glass-card rounded-2xl p-8">
          <p className="text-red-300 font-medium">{error || 'Organization not found.'}</p>
          <button
            type="button"
            onClick={() => onNavigate({ page: 'organizations' })}
            className="mt-4 px-4 py-2 text-sm font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl"
          >
            Back to Organizations
          </button>
        </div>
      </div>
    );
  }

  const { organization: org, campaigns, opportunities, reviews, recentDonations, canReview, myReview } = data;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <button
        type="button"
        onClick={() => onNavigate({ page: 'organizations', initialCategory: org.category })}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-white bg-white/10 hover:bg-white/20 px-3.5 py-1.5 rounded-xl border border-white/20 mb-6 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        Back to Directory
      </button>

      {/* Cover & Header */}
      <div className="glass-card rounded-2xl overflow-hidden">
        <div className="h-56 sm:h-72 bg-[#101820] relative">
          <ResilientImage
            src={org.cover_url || org.logo_url}
            alt={`${org.name} cover`}
            className="w-full h-full object-cover"
            fallbackTitle={org.name}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#101820]/95 via-[#101820]/45 to-transparent" />
          <div className="absolute bottom-5 left-5 right-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4 text-white">
            <div className="flex items-end gap-4">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden border-2 border-white/80 bg-[#15202B] shrink-0">
                <ResilientImage src={org.logo_url} alt={`${org.name} logo`} className="w-full h-full object-cover" />
              </div>
              <div>
                <div className="flex items-center gap-2 text-xs text-[#16A9E0] font-semibold">
                  <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                  <span>Verified Organization · {org.category}</span>
                </div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1 text-white">{org.name}</h1>
                <p className="text-xs sm:text-sm text-[#D4DCE2]">
                  {org.org_type} · {org.city}, {org.state}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={handleToggleSave}
                className="px-3.5 py-2 text-xs font-semibold text-white bg-white/15 hover:bg-white/25 backdrop-blur-sm border border-white/30 rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                Save
              </button>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'donate', orgId: org.id })}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl whitespace-nowrap"
              >
                Donate Now
              </button>
            </div>
          </div>
        </div>

        {savedNotice && (
          <div className="px-6 py-2.5 bg-[#16A9E0]/20 border-b border-[#16A9E0]/30 text-xs font-medium text-white">
            {savedNotice}
          </div>
        )}

        <div className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 space-y-8">
            <section>
              <h2 className="font-display text-xl font-bold text-white">About the Organization</h2>
              <p className="mt-3 text-[#D4DCE2] leading-relaxed whitespace-pre-line">{org.description}</p>
            </section>

            {/* Active Campaigns */}
            <section>
              <h2 className="font-display text-xl font-bold text-white mb-4">Active Campaigns</h2>
              {campaigns.length === 0 ? (
                <p className="text-sm text-[#D4DCE2] p-6 rounded-xl border border-white/15 bg-white/5">
                  No active campaigns right now. You can still donate directly to the organization&apos;s general fund.
                </p>
              ) : (
                <div className="space-y-4">
                  {campaigns.map((camp) => {
                    const pct = Math.min(100, Math.round((camp.amount_raised / Math.max(1, camp.target_amount)) * 100));
                    return (
                      <div key={camp.id} className="p-5 rounded-xl border border-white/15 bg-white/5 flex flex-col sm:flex-row gap-4">
                        <div className="w-full sm:w-44 aspect-[16/9] sm:aspect-[4/3] rounded-lg overflow-hidden shrink-0 bg-[#15202B]">
                          <ResilientImage src={camp.image_url} alt={camp.title} className="w-full h-full object-cover" />
                        </div>
                        <div className="flex-1">
                          <h3 className="font-display font-bold text-white">{camp.title}</h3>
                          <p className="mt-1 text-sm text-[#D4DCE2] line-clamp-2">{camp.description}</p>
                          <div className="mt-3">
                            <div className="flex justify-between text-xs mb-1">
                              <span className="font-semibold text-white tabular-nums">
                                {formatInr(camp.amount_raised)} raised
                              </span>
                              <span className="text-[#D4DCE2] tabular-nums">
                                Target {formatInr(camp.target_amount)} ({pct}%)
                              </span>
                            </div>
                            <div className="h-2 bg-white/15 rounded-full overflow-hidden">
                              <div className="h-full bg-[#16A9E0] rounded-full" style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                          <div className="mt-3 flex justify-end">
                            <button
                              type="button"
                              onClick={() => onNavigate({ page: 'donate', orgId: org.id, campaignId: camp.id })}
                              className="px-4 py-1.5 text-xs font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-lg"
                            >
                              Donate to Campaign
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Volunteer Opportunities */}
            <section>
              <h2 className="font-display text-xl font-bold text-white mb-4">Volunteer Opportunities</h2>
              {opportunities.length === 0 ? (
                <p className="text-sm text-[#D4DCE2] p-6 rounded-xl border border-white/15 bg-white/5">
                  No open volunteer events listed currently.
                </p>
              ) : (
                <div className="space-y-3">
                  {opportunities.map((opp) => (
                    <div key={opp.id} className="p-4 rounded-xl border border-white/15 bg-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <h3 className="font-display font-semibold text-white">{opp.title}</h3>
                        <p className="mt-1 text-sm text-[#D4DCE2]">{opp.description}</p>
                        <p className="mt-2 text-xs text-[#D4DCE2]/80">
                          {opp.location} · {formatDate(opp.event_date)} · {opp.event_time} · Skills: {opp.required_skills}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onNavigate({ page: 'volunteer-opportunity', opportunityId: opp.id })}
                        className="px-4 py-2 text-xs font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl whitespace-nowrap shrink-0"
                      >
                        Apply Now
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Reviews Section */}
            <section id="reviews" className="pt-4 border-t border-white/15">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
                <div>
                  <h2 className="font-display text-xl font-bold text-white">Reviews</h2>
                  <p className="text-xs text-[#D4DCE2]/80 mt-0.5">
                    Donor ratings and feedback are stored securely and require admin moderation before appearing publicly.
                  </p>
                </div>
                {org.review_count > 0 && (
                  <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-white tabular-nums">
                    <Star className="w-4 h-4 text-amber-400 fill-amber-400" aria-hidden="true" />
                    <span>{org.avg_rating} / 5.0</span>
                    <span className="text-[#D4DCE2] font-normal">
                      ({org.review_count} {org.review_count === 1 ? 'review' : 'reviews'})
                    </span>
                  </div>
                )}
              </div>

              {reviews.length === 0 ? (
                <div className="p-6 rounded-xl border border-white/15 bg-white/5 text-sm text-[#D4DCE2] mb-6">
                  No published donor reviews yet for this organization.
                </div>
              ) : (
                <div className="space-y-4 mb-6">
                  {reviews.map((rev) => (
                    <div key={rev.id} className="p-5 rounded-xl border border-white/15 bg-white/5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1" aria-label={`${rev.rating} out of 5 stars`}>
                          {[1, 2, 3, 4, 5].map((starVal) => (
                            <Star
                              key={starVal}
                              className={`w-4 h-4 ${
                                starVal <= rev.rating ? 'text-amber-400 fill-amber-400' : 'text-white/25'
                              }`}
                              aria-hidden="true"
                            />
                          ))}
                        </div>
                        <span className="text-xs text-[#D4DCE2]/75 tabular-nums">{formatDate(rev.created_at)}</span>
                      </div>
                      <h3 className="mt-2 font-display font-semibold text-white">{rev.title}</h3>
                      <p className="mt-1 text-sm text-[#D4DCE2]">{rev.comment}</p>
                      <p className="mt-2 text-xs text-[#16A9E0] font-medium">
                        {rev.donor_name} · Verified Donor
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {myReview && (
                <div
                  className={`mb-5 p-4 rounded-xl border text-xs ${
                    myReview.status === 'Approved'
                      ? 'bg-[#16A9E0]/20 border-[#16A9E0]/40 text-white'
                      : myReview.status === 'Rejected'
                      ? 'bg-red-500/20 border-red-400/40 text-red-200'
                      : 'bg-amber-500/20 border-amber-400/40 text-amber-100'
                  }`}
                >
                  <p className="font-semibold">Your Submitted Review Status: {myReview.status}</p>
                  <p className="mt-1">
                    {myReview.status === 'Pending' &&
                      'Your feedback is saved and awaiting admin moderation before appearing publicly.'}
                    {myReview.status === 'Approved' && 'Your review is published above. You can update it below if needed.'}
                    {myReview.status === 'Rejected' &&
                      `Your review was not approved for public display.${myReview.admin_note ? ` Note: ${myReview.admin_note}` : ''}`}
                  </p>
                </div>
              )}

              {canReview ? (
                <form onSubmit={handleReviewSubmit} className="p-5 rounded-xl border border-[#16A9E0]/35 bg-[#16A9E0]/10 space-y-4">
                  <h3 className="font-display text-base font-bold text-white">
                    {myReview ? 'Update Your Review' : 'Write a Review'}
                  </h3>
                  <div>
                    <label className="block text-xs font-medium text-[#D4DCE2] mb-1.5">Star Rating</label>
                    <div className="flex items-center gap-1.5">
                      {[1, 2, 3, 4, 5].map((num) => (
                        <button
                          key={num}
                          type="button"
                          onClick={() => setRating(num)}
                          className="p-1 focus:outline-none"
                          aria-label={`Rate ${num} stars`}
                        >
                          <Star
                            className={`w-6 h-6 ${
                              num <= rating ? 'text-amber-400 fill-amber-400' : 'text-white/25'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#D4DCE2] mb-1">Review Title</label>
                    <input
                      type="text"
                      required
                      value={reviewTitle}
                      onChange={(e) => setReviewTitle(e.target.value)}
                      placeholder="Summarize your experience"
                      className="w-full px-3 py-2 text-sm border border-white/20 rounded-xl bg-[#101820]/80 text-white placeholder-[#D4DCE2]/50 focus:outline-none focus:ring-2 focus:ring-[#16A9E0]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#D4DCE2] mb-1">Feedback Comment</label>
                    <textarea
                      required
                      rows={3}
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder="Share how this organization handled your contribution and updates..."
                      className="w-full px-3 py-2 text-sm border border-white/20 rounded-xl bg-[#101820]/80 text-white placeholder-[#D4DCE2]/50 focus:outline-none focus:ring-2 focus:ring-[#16A9E0]"
                    />
                  </div>
                  {reviewFeedback && (
                    <p
                      className={`text-xs font-medium ${
                        reviewFeedback.type === 'success' ? 'text-[#16A9E0]' : 'text-red-300'
                      }`}
                    >
                      {reviewFeedback.text}
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={reviewSubmitting}
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl disabled:opacity-50"
                  >
                    {reviewSubmitting ? 'Submitting...' : 'Submit Review for Moderation'}
                  </button>
                </form>
              ) : (
                <div className="p-4 rounded-xl border border-white/15 bg-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <p className="text-xs text-[#D4DCE2]">
                    {user?.role === 'donor'
                      ? `Complete a donation to ${org.name} to unlock verified donor reviews.`
                      : `Have you previously donated to ${org.name}? Sign in as a Donor to submit a rating and review.`}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      user?.role === 'donor'
                        ? onNavigate({ page: 'donate', orgId: org.id })
                        : onNavigate({ page: 'auth-donor', mode: 'signin' })
                    }
                    className="px-3.5 py-2 text-xs font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl whitespace-nowrap shrink-0"
                  >
                    {user?.role === 'donor' ? 'Donate to Review' : 'Donor Sign In'}
                  </button>
                </div>
              )}
            </section>
          </div>

          {/* Right Sidebar Details */}
          <aside className="lg:col-span-4 space-y-6">
            <div className="p-5 rounded-xl border border-white/15 bg-white/5 space-y-4">
              <h2 className="font-display text-base font-bold text-white">Trust &amp; Verification</h2>
              <div className="space-y-2.5 text-sm">
                <div className="flex justify-between gap-2">
                  <span className="text-[#D4DCE2]">Total Raised</span>
                  <span className="font-semibold text-white tabular-nums">{formatInr(org.total_raised)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#D4DCE2]">Registration No.</span>
                  <span className="font-mono text-xs text-white">{org.registration_number}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#D4DCE2]">Verified Settlement</span>
                  <span className="text-xs text-[#16A9E0] font-medium text-right">
                    {org.bank_name} ({org.bank_account_masked})
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'donate', orgId: org.id })}
                className="w-full py-2.5 text-sm font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl transition-colors"
              >
                Donate Safely Now
              </button>
            </div>

            <div className="p-5 rounded-xl border border-white/15 bg-white/5 space-y-3">
              <h2 className="font-display text-base font-bold text-white">Contact Organization</h2>
              <div className="space-y-2.5 text-sm text-[#D4DCE2]">
                <p className="flex items-start gap-2">
                  <MapPin className="w-4 h-4 text-[#16A9E0] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    {org.address}, {org.city}, {org.state} – {org.pin_code}
                  </span>
                </p>
                <p className="flex items-center gap-2">
                  <Phone className="w-4 h-4 text-[#16A9E0] shrink-0" aria-hidden="true" />
                  <span className="tabular-nums">{org.contact_phone}</span>
                </p>
                <p className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-[#16A9E0] shrink-0" aria-hidden="true" />
                  <a href={`mailto:${org.contact_email}`} className="text-[#16A9E0] hover:underline truncate">
                    {org.contact_email}
                  </a>
                </p>
                {org.website && (
                  <p className="flex items-center gap-2">
                    <Globe className="w-4 h-4 text-[#16A9E0] shrink-0" aria-hidden="true" />
                    <span className="truncate">{org.website}</span>
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'contact' })}
                className="w-full py-2 text-xs font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl transition-colors"
              >
                Ask GiveHope Support
              </button>
            </div>

            <div className="p-5 rounded-xl border border-white/15 bg-white/5">
              <h2 className="font-display text-base font-bold text-white mb-3">Recent Contributions</h2>
              {recentDonations.length === 0 ? (
                <p className="text-xs text-[#D4DCE2]">Be the first to support this organization.</p>
              ) : (
                <ul className="space-y-3">
                  {recentDonations.map((d) => (
                    <li key={d.id} className="text-xs pb-3 border-b border-white/10 last:border-0 last:pb-0">
                      <div className="flex justify-between font-medium text-white">
                        <span>{d.display_name}</span>
                        <span className="tabular-nums text-[#16A9E0]">{formatInr(d.amount)}</span>
                      </div>
                      {d.message && <p className="mt-1 text-[#D4DCE2]/80 italic">&ldquo;{d.message}&rdquo;</p>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

export function CampaignsDirectoryPage({ onNavigate }: { onNavigate: (r: AppRoute) => void }) {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (category !== 'All') params.set('category', category);
    apiFetch<{ campaigns: Campaign[]; categories: string[] }>(`/api/public/campaigns?${params.toString()}`)
      .then((res) => {
        setCampaigns(res.campaigns);
        setCategories(res.categories);
      })
      .finally(() => setLoading(false));
  }, [search, category]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="glass-card rounded-3xl p-6 sm:p-8 mb-8">
        <p className="text-xs font-semibold uppercase tracking-widest text-[#16A9E0]">Fundraising Drives</p>
        <h1 className="mt-1 font-display text-3xl sm:text-4xl font-bold text-white">Active Fundraising Campaigns</h1>
        <p className="mt-2 text-sm sm:text-base text-[#D4DCE2]">
          Every campaign is reviewed and approved by administrators before accepting contributions.
        </p>
      </div>

      <div className="glass-card p-4 rounded-2xl flex flex-col sm:flex-row gap-3 mb-8">
        <div className="flex-1">
          <SearchAutocomplete
            scope="campaigns"
            value={search}
            onChange={setSearch}
            onSelectSuggestion={(item: SearchSuggestion) => {
              if (item.kind === 'category') {
                setCategory(item.category);
                setSearch('');
              } else {
                setCategory('All');
                setSearch(item.label);
              }
            }}
            placeholder="Search campaigns, causes, or NGOs..."
            ariaLabel="Search active fundraising campaigns"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {['All', ...categories].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap ${
                category === cat
                  ? 'bg-[#16A9E0] text-white'
                  : 'bg-white/10 text-[#D4DCE2] hover:bg-white/20 hover:text-white border border-white/15'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-96 rounded-2xl bg-white/10 animate-pulse" />
          ))}
        </div>
      ) : campaigns.length === 0 ? (
        <div className="glass-card p-12 rounded-2xl text-center text-[#D4DCE2]">
          No active campaigns match your current filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {campaigns.map((camp) => {
            const pct = Math.min(100, Math.round((camp.amount_raised / Math.max(1, camp.target_amount)) * 100));
            return (
              <article key={camp.id} className="glass-card glass-card-hover rounded-2xl overflow-hidden flex flex-col">
                <div className="aspect-[16/9] bg-[#15202B]">
                  <ResilientImage src={camp.image_url} alt={camp.title} className="w-full h-full object-cover" />
                </div>
                <div className="p-5 flex-1 flex flex-col">
                  <p className="text-xs text-[#16A9E0] font-semibold">
                    {camp.organization_name} · {camp.category}
                  </p>
                  <h2 className="mt-1.5 font-display text-lg font-bold text-white">{camp.title}</h2>
                  <p className="mt-2 text-sm text-[#D4DCE2] line-clamp-3 flex-1">{camp.description}</p>
                  <p className="mt-3 text-xs text-[#D4DCE2]/80">Beneficiaries: {camp.beneficiary_details}</p>

                  <div className="mt-4">
                    <div className="flex justify-between text-xs mb-1.5">
                      <span className="font-semibold text-white tabular-nums">
                        {formatInr(camp.amount_raised)} raised
                      </span>
                      <span className="text-[#D4DCE2] tabular-nums">
                        Goal {formatInr(camp.target_amount)} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 bg-white/15 rounded-full overflow-hidden">
                      <div className="h-full bg-[#16A9E0] rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-white/15 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => onNavigate({ page: 'org-detail', orgId: camp.organization_id })}
                      className="text-xs font-medium text-[#D4DCE2] hover:text-[#16A9E0]"
                    >
                      View NGO
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate({ page: 'donate', orgId: camp.organization_id, campaignId: camp.id })}
                      className="px-4 py-2 text-xs font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl transition-colors"
                    >
                      Donate Now
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function VolunteerPublicPage({
  user,
  onNavigate,
}: {
  user: User | null;
  onNavigate: (r: AppRoute) => void;
}) {
  const [opportunities, setOpportunities] = useState<VolunteerOpportunity[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ opportunities: VolunteerOpportunity[] }>('/api/public/opportunities')
      .then((res) => setOpportunities(res.opportunities))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="glass-card rounded-3xl p-7 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#16A9E0]">Community Action</p>
          <h1 className="mt-1 font-display text-3xl sm:text-4xl font-bold text-white">Volunteer Opportunities</h1>
          <p className="mt-3 text-base text-[#D4DCE2]">
            Find meaningful ways to make a difference.
          </p>
        </div>
        <div className="flex flex-wrap gap-3 shrink-0">
          {user?.role === 'volunteer' ? (
            <button
              type="button"
              onClick={() => onNavigate({ page: 'dashboard-volunteer' })}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl"
            >
              Open Volunteer Dashboard
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'auth-volunteer', mode: 'register' })}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl"
              >
                Create Volunteer Account
              </button>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'auth-volunteer', mode: 'signin' })}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl"
              >
                Volunteer Sign In
              </button>
            </>
          )}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-80 rounded-2xl bg-white/10 animate-pulse" />
          ))}
        </div>
      ) : opportunities.length === 0 ? (
        <div className="glass-card p-10 rounded-2xl text-center text-[#D4DCE2]">
          No open opportunities at the moment.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
          {opportunities.map((opp) => {
            const visual = getOpportunityVisual(opp.title);
            return (
              <article
                key={opp.id}
                role="button"
                tabIndex={0}
                onClick={() => onNavigate({ page: 'volunteer-opportunity', opportunityId: opp.id })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onNavigate({ page: 'volunteer-opportunity', opportunityId: opp.id });
                  }
                }}
                className="glass-card glass-card-hover rounded-2xl overflow-hidden flex flex-col cursor-pointer text-left"
              >
                <div className="relative h-44 overflow-hidden">
                  <img
                    src={visual.image}
                    alt={opp.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#101820]/90 via-[#101820]/30 to-transparent" />
                  <p className="absolute bottom-3 left-5 right-5 text-xs font-semibold text-[#16A9E0] truncate">
                    {opp.organization_name}
                  </p>
                </div>

                <div className="p-5 flex-1 flex flex-col">
                  <h2 className="font-display text-xl font-bold text-white">{opp.title}</h2>
                  <p className="mt-2 text-sm text-[#D4DCE2] flex-1 line-clamp-3">{opp.description}</p>
                  <div className="mt-4 pt-3 border-t border-white/15 space-y-1.5 text-xs text-[#D4DCE2]">
                    <p className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#16A9E0]" aria-hidden="true" />
                      {opp.location}
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-[#16A9E0]" aria-hidden="true" />
                      {formatDate(opp.event_date)} · {opp.event_time}
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-[#16A9E0]" aria-hidden="true" />
                      {opp.slots} spots · Skills: {opp.required_skills}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onNavigate({ page: 'volunteer-opportunity', opportunityId: opp.id });
                    }}
                    className="mt-5 w-full py-2.5 text-sm font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    Apply Now
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function VolunteerOpportunityDetailPage({
  opportunityId,
  user,
  draft,
  onSaveDraft,
  onUserUpdated,
  onNavigate,
}: {
  opportunityId: number;
  user: User | null;
  draft: VolunteerApplicationDraft | null;
  onSaveDraft: (d: VolunteerApplicationDraft | null) => void;
  onUserUpdated: (u: User) => void;
  onNavigate: (r: AppRoute) => void;
}) {
  const [opp, setOpp] = useState<VolunteerOpportunity | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const matchingDraft = draft && draft.opportunityId === opportunityId ? draft : null;

  const [fullName, setFullName] = useState(matchingDraft?.fullName || user?.full_name || '');
  const [email, setEmail] = useState(matchingDraft?.email || user?.email || '');
  const [phone, setPhone] = useState(matchingDraft?.phone || user?.phone || '');
  const [location, setLocation] = useState(matchingDraft?.location || user?.location || '');
  const [skills, setSkills] = useState(matchingDraft?.skills || user?.skills || '');
  const [availability, setAvailability] = useState(
    matchingDraft?.availability || user?.availability || 'Weekends (Saturday & Sunday)'
  );
  const [focusChoice, setFocusChoice] = useState(matchingDraft?.focusChoice || '');
  const [message, setMessage] = useState(matchingDraft?.message || '');

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    setLoading(true);
    apiFetch<{ opportunity: VolunteerOpportunity }>(`/api/public/opportunities/${opportunityId}`)
      .then((res) => {
        setOpp(res.opportunity);
        const visual = getOpportunityVisual(res.opportunity.title);
        if (!focusChoice && visual.choices.length > 0) {
          setFocusChoice(visual.choices[0]);
        }
        setError('');
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, [opportunityId]);

  useEffect(() => {
    if (user) {
      if (!fullName) setFullName(user.full_name);
      if (!email) setEmail(user.email);
      if (!phone) setPhone(user.phone);
      if (!location) setLocation(user.location);
      if (!skills) setSkills(user.skills);
      if (!availability && user.availability) setAvailability(user.availability);
    }
  }, [user?.id]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    setSuccessMsg('');

    const currentDraft: VolunteerApplicationDraft = {
      opportunityId,
      fullName,
      email,
      phone,
      location,
      skills,
      availability,
      focusChoice,
      message,
    };

    if (!user || user.role !== 'volunteer') {
      onSaveDraft(currentDraft);
      onNavigate({ page: 'auth-volunteer', mode: 'register' });
      return;
    }

    setSubmitting(true);
    try {
      const combinedMotivation = focusChoice
        ? `[Role Focus: ${focusChoice}] ${message.trim()}`
        : message.trim();

      const res = await apiFetch<{ message: string }>('/api/volunteer/apply', {
        method: 'POST',
        body: JSON.stringify({
          opportunityId,
          fullName,
          email,
          phone,
          location,
          skills,
          availability,
          motivation: combinedMotivation,
        }),
      });
      onSaveDraft(null);
      setSuccessMsg(res.message);
      onUserUpdated({
        ...user,
        full_name: fullName || user.full_name,
        phone: phone || user.phone,
        location: location || user.location,
        skills: skills || user.skills,
        availability: availability || user.availability,
      });
    } catch (err) {
      setSubmitError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-12 space-y-6">
        <div className="h-64 rounded-2xl bg-white/10 animate-pulse" />
        <div className="h-96 rounded-2xl bg-white/10 animate-pulse" />
      </div>
    );
  }

  if (error || !opp) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <div className="glass-card rounded-2xl p-8">
          <p className="text-red-300 font-medium">{error || 'Volunteer opportunity not found.'}</p>
          <button
            type="button"
            onClick={() => onNavigate({ page: 'volunteer-public' })}
            className="mt-4 px-5 py-2.5 text-sm font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl"
          >
            Back to Volunteer Opportunities
          </button>
        </div>
      </div>
    );
  }

  const visual = getOpportunityVisual(opp.title);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <button
        type="button"
        onClick={() => onNavigate({ page: 'volunteer-public' })}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-white bg-white/10 hover:bg-white/20 px-3.5 py-1.5 rounded-xl border border-white/20 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        Back to Volunteer Opportunities
      </button>

      {/* Opportunity Hero Card */}
      <div className="glass-card rounded-3xl overflow-hidden">
        <div className="relative h-56 sm:h-72">
          <img
            src={visual.image}
            alt={opp.title}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#101820]/95 via-[#101820]/45 to-transparent" />
          <div className="absolute bottom-6 left-6 right-6">
            <span className="text-xs font-semibold uppercase tracking-widest text-[#16A9E0]">
              {opp.organization_name}
            </span>
            <h1 className="mt-1 font-display text-2xl sm:text-4xl font-bold text-white">{opp.title}</h1>
            <div className="mt-3 flex flex-wrap gap-4 text-xs sm:text-sm text-[#D4DCE2]">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-[#16A9E0]" /> {opp.location}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-[#16A9E0]" /> {formatDate(opp.event_date)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-[#16A9E0]" /> {opp.event_time}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[#16A9E0]" /> {opp.slots} spots open
              </span>
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5 space-y-6">
            <div>
              <h2 className="font-display text-lg font-bold text-white">About This Opportunity</h2>
              <p className="mt-2 text-sm text-[#D4DCE2] leading-relaxed">{opp.description}</p>
            </div>
            <div>
              <h3 className="font-display text-sm font-bold uppercase tracking-wider text-[#16A9E0]">
                What You Will Do
              </h3>
              <ul className="mt-3 space-y-2.5 text-sm text-[#D4DCE2]">
                {visual.checklist.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#16A9E0] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="p-4 rounded-xl bg-white/5 border border-white/15 text-xs text-[#D4DCE2]">
              <strong className="text-white">Helpful Skills:</strong> {opp.required_skills}
            </div>
          </div>

          <div className="lg:col-span-7">
            {successMsg ? (
              <div className="p-6 sm:p-8 rounded-2xl bg-[#16A9E0]/15 border border-[#16A9E0]/35 text-center space-y-4">
                <CheckCircle2 className="w-12 h-12 text-[#16A9E0] mx-auto" aria-hidden="true" />
                <h2 className="font-display text-2xl font-bold text-white">Application Submitted!</h2>
                <p className="text-sm text-[#D4DCE2]">{successMsg}</p>
                <div className="flex flex-wrap justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => onNavigate({ page: 'dashboard-volunteer' })}
                    className="px-5 py-2.5 text-sm font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl"
                  >
                    Track in Volunteer Dashboard
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate({ page: 'volunteer-public' })}
                    className="px-5 py-2.5 text-sm font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl"
                  >
                    Browse More Opportunities
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="p-6 rounded-2xl bg-white/5 border border-white/15 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-xl font-bold text-white">Apply for {opp.title}</h2>
                  {!user && (
                    <span className="text-xs font-medium text-[#16A9E0]">Sign-up completes submission</span>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#D4DCE2] mb-1">{visual.roleLabel} *</label>
                  <select
                    value={focusChoice}
                    onChange={(e) => setFocusChoice(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-white/20 rounded-xl bg-[#15202B] text-white focus:outline-none focus:ring-2 focus:ring-[#16A9E0]"
                  >
                    {visual.choices.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#D4DCE2] mb-1">Full Name *</label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Your full name"
                      className="w-full px-3.5 py-2.5 text-sm border border-white/20 rounded-xl bg-[#101820]/80 text-white placeholder-[#D4DCE2]/50 focus:outline-none focus:ring-2 focus:ring-[#16A9E0]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#D4DCE2] mb-1">Email *</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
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
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98..."
                      className="w-full px-3.5 py-2.5 text-sm border border-white/20 rounded-xl bg-[#101820]/80 text-white placeholder-[#D4DCE2]/50 focus:outline-none focus:ring-2 focus:ring-[#16A9E0]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#D4DCE2] mb-1">Location *</label>
                    <input
                      type="text"
                      required
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="City / Neighborhood"
                      className="w-full px-3.5 py-2.5 text-sm border border-white/20 rounded-xl bg-[#101820]/80 text-white placeholder-[#D4DCE2]/50 focus:outline-none focus:ring-2 focus:ring-[#16A9E0]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#D4DCE2] mb-1">Skills or Interests *</label>
                    <input
                      type="text"
                      required
                      value={skills}
                      onChange={(e) => setSkills(e.target.value)}
                      placeholder="e.g., Sorting, Teaching, First Aid"
                      className="w-full px-3.5 py-2.5 text-sm border border-white/20 rounded-xl bg-[#101820]/80 text-white placeholder-[#D4DCE2]/50 focus:outline-none focus:ring-2 focus:ring-[#16A9E0]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#D4DCE2] mb-1">Availability *</label>
                    <select
                      value={availability}
                      onChange={(e) => setAvailability(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm border border-white/20 rounded-xl bg-[#15202B] text-white focus:outline-none focus:ring-2 focus:ring-[#16A9E0]"
                    >
                      <option>Weekends (Saturday &amp; Sunday)</option>
                      <option>Weekdays (Morning)</option>
                      <option>Weekdays (Evening)</option>
                      <option>Flexible / Full Week</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#D4DCE2] mb-1">Message / Motivation *</label>
                  <textarea
                    required
                    rows={3}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder={`Tell ${opp.organization_name} how you'd like to help with ${opp.title}...`}
                    className="w-full px-3.5 py-2.5 text-sm border border-white/20 rounded-xl bg-[#101820]/80 text-white placeholder-[#D4DCE2]/50 focus:outline-none focus:ring-2 focus:ring-[#16A9E0]"
                  />
                </div>

                {submitError && (
                  <div className="p-3 rounded-xl bg-red-500/20 border border-red-400/40 text-xs text-red-200">
                    {submitError}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => onNavigate({ page: 'volunteer-public' })}
                    className="px-4 py-2.5 text-sm font-medium text-[#D4DCE2] hover:text-white bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-6 py-2.5 text-sm font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl inline-flex items-center gap-2 disabled:opacity-50 transition-colors"
                  >
                    {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                    {user?.role === 'volunteer'
                      ? submitting
                        ? 'Submitting Application...'
                        : 'Submit Volunteer Application'
                      : 'Continue to Volunteer Sign Up'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
