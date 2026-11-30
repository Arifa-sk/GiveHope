import {
  ArrowRight,
  Building2,
  CalendarHeart,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  GraduationCap,
  HandHeart,
  HeartHandshake,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { AppRoute, FeatureTopicId } from '../types/givehope';

interface FeatureDetailConfig {
  id: FeatureTopicId;
  title: string;
  tagline: string;
  summary: string;
  detailedExplanation: string[];
  image: string;
  imageAlt: string;
  icon: typeof HandHeart;
  steps: Array<{ number: string; title: string; detail: string }>;
  safeguards: string[];
  whoItHelps: string;
  primaryAction: {
    label: string;
    route: AppRoute;
  };
  secondaryAction: {
    label: string;
    route: AppRoute;
  };
}

export const FEATURE_TOPIC_DETAILS: Record<FeatureTopicId, FeatureDetailConfig> = {
  'direct-donations': {
    id: 'direct-donations',
    title: 'Direct Donations',
    tagline: 'Transparent, Verified Contributions Directly Supporting Care Homes & Trusts',
    summary:
      'Send monetary contributions or essential supplies directly to document-verified orphanages, old age homes, and relief trusts with instant digital receipts.',
    detailedExplanation: [
      'Direct Donations on GiveHope – Helping Hands remove opaque middlemen so your financial gift or essential item pledge directly reaches the care home or charitable campaign you select. Every listed trust submits legal registration certificates and verified bank account details before a single rupee can be collected.',
      'Supporters can contribute to an ongoing emergency campaign—such as nutrition drives, medical camps, school kits, or clean water installations—or give directly to a verified orphanage or old age home. Every completed donation generates a unique receipt number, transaction reference, and downloadable PDF receipt.',
    ],
    image: '/src/assets/images/org_food_relief_1796002636095.jpg',
    imageAlt: 'Community members preparing nutritious meals and essential supply kits for families in need',
    icon: HeartHandshake,
    steps: [
      {
        number: '01',
        title: 'Choose a Verified Organization or Campaign',
        detail: 'Browse approved orphanages, elder care centers, or urgent relief campaigns and review their registration number and beneficiary goals.',
      },
      {
        number: '02',
        title: 'Select Amount or Essential Support',
        detail: 'Pick an instant contribution tier or custom amount, attach an optional encouraging note, or choose anonymous giving.',
      },
      {
        number: '03',
        title: 'Verified Payment Processing',
        detail: 'Complete checkout safely through Razorpay test/live-configured verification with signature checks on the server.',
      },
      {
        number: '04',
        title: 'Instant Receipt & Lifetime Tracking',
        detail: 'Download your official receipt immediately and track all historical contributions inside your Donor Dashboard.',
      },
    ],
    safeguards: [
      '100% of public organizations pass document, registration, and bank mandate verification prior to activation.',
      'Masked settlement account details are displayed openly for donor confidence.',
      'Server-side payment validation prevents tampering and keeps full audit trails.',
      'Instant receipt generation with transaction reference and organization registration ID.',
    ],
    whoItHelps: 'Orphanages, elder care homes, school meal programs, rural clinics, and families facing urgent hardship.',
    primaryAction: { label: 'Make a Donation Now', route: { page: 'donate' } },
    secondaryAction: { label: 'Browse Active Campaigns', route: { page: 'campaigns' } },
  },
  'connect-organizations': {
    id: 'connect-organizations',
    title: 'Connect with Organizations',
    tagline: 'Discover Trusted Orphanages, Old Age Homes & Grassroots Trusts Near You',
    summary:
      'Search and connect directly with verified shelters, community kitchens, and welfare organizations filtered by city, category, and urgent needs.',
    detailedExplanation: [
      'Finding genuine local organizations can be difficult when information is scattered or unverified. GiveHope provides a clean, searchable directory where donors, families, and volunteers can quickly locate orphanages, old age homes, education trusts, and medical relief centers across cities.',
      'Each organization profile displays verified contact numbers, street addresses, active campaigns, volunteer openings, and authentic community reviews from previous supporters. You can connect directly to coordinate in-person visits, bulk supply drop-offs, or sustained monthly support.',
    ],
    image: '/src/assets/images/bright_home_emotional_1796007457105.jpg',
    imageAlt: 'Community members smiling and connecting warmly with verified local organizations',
    icon: Building2,
    steps: [
      {
        number: '01',
        title: 'Search by Category or City',
        detail: 'Use instant search suggestions or quick filters for Orphanages, Old Age Homes, Food Relief, Healthcare, or Education.',
      },
      {
        number: '02',
        title: 'Inspect Verified Organization Profiles',
        detail: 'Read mission statements, check registration IDs, view photo galleries, and verify active fundraising goals.',
      },
      {
        number: '03',
        title: 'Read Authentic Donor Reviews',
        detail: 'Review moderated ratings and testimonials from community members who have visited or donated.',
      },
      {
        number: '04',
        title: 'Reach Out or Take Action',
        detail: 'Donate directly, apply for a volunteer shift, or contact the organizer using verified phone and email details.',
      },
    ],
    safeguards: [
      'Every directory listing requires explicit Admin approval before becoming visible.',
      'Verified city, pin code, and phone coordinates make local outreach straightforward.',
      'Dedicated category views let you jump straight to Orphanages or Old Age Homes.',
      'Moderated community reviews ensure honest, spam-free feedback.',
    ],
    whoItHelps: 'Compassionate citizens, corporate CSR teams, families seeking neighborhood causes, and local care homes.',
    primaryAction: { label: 'Explore All Organizations', route: { page: 'organizations' } },
    secondaryAction: { label: 'Search Orphanages', route: { page: 'organizations', initialCategory: 'Orphanages' } },
  },
  'student-volunteering': {
    id: 'student-volunteering',
    title: 'Student Volunteering',
    tagline: 'Hands-On Community Service, Mentorship & Skill-Based Youth Outreach',
    summary:
      'Empower students and young adults to contribute weekend hours, tutoring, digital literacy, and event coordination with verified non-profits.',
    detailedExplanation: [
      'Student Volunteering turns empathy into real-world experience. High school, college, and university students can browse curated volunteer openings tailored to weekend availability, teaching skills, healthcare camps, elder companionship, and community meal drives.',
      'When students apply for an opportunity, organizers review their skills and availability directly inside the Organizer Portal. Once completed, applications move to Completed status, giving students a verifiable record of community hours and meaningful social impact.',
    ],
    image: '/src/assets/images/hero_helping_hands_1796002634481.jpg',
    imageAlt: 'Young student volunteers coordinating outreach kits and mentoring community members',
    icon: GraduationCap,
    steps: [
      {
        number: '01',
        title: 'Browse Open Volunteer Shifts',
        detail: 'Filter opportunities by location, date, time slot, and required skills like tutoring, coordination, or first aid.',
      },
      {
        number: '02',
        title: 'Build Your Volunteer Profile',
        detail: 'Register once with your location, skills, and weekend or weekday availability for faster applications.',
      },
      {
        number: '03',
        title: 'Submit Your Motivation & Apply',
        detail: 'Select an opportunity, share why you want to help, and track live Pending, Accepted, or Completed status.',
      },
      {
        number: '04',
        title: 'Serve & Record Community Hours',
        detail: 'Collaborate with on-ground organizers and build a verified history of your grassroots service.',
      },
    ],
    safeguards: [
      'All volunteer shifts are hosted exclusively by admin-verified organizations.',
      'Clear schedules, venue details, and slot limits prevent overcrowding or confusion.',
      'Draft preservation ensures your application details are saved even if you sign in mid-flow.',
      'Organizers confirm attendance and mark completed service directly in the platform.',
    ],
    whoItHelps: 'College NSS units, high school clubs, university students, and young professionals giving back on weekends.',
    primaryAction: { label: 'Find Volunteer Opportunities', route: { page: 'volunteer-public' } },
    secondaryAction: { label: 'Sign Up as a Volunteer', route: { page: 'auth-volunteer', mode: 'register' } },
  },
  'celebrate-bonds': {
    id: 'celebrate-bonds',
    title: 'Celebrate and Build Bonds',
    tagline: 'Turn Birthdays, Anniversaries & Festivals Into Shared Moments of Joy',
    summary:
      'Mark personal milestones by sponsoring celebratory meals, cultural afternoons, or gift kits at orphanages and old age homes.',
    detailedExplanation: [
      'Milestones feel brighter when shared with people who rarely receive visitors or festive celebrations. GiveHope makes it simple to celebrate birthdays, family anniversaries, graduations, and festivals by sponsoring special meals, cake cuttings, story sessions, or companionship visits at verified orphanages and elder homes.',
      'Whether you organize an in-person afternoon visit through a verified host or sponsor a celebration campaign from afar with a heartfelt message, your gesture combats loneliness among senior citizens and creates joyful childhood memories for children in care.',
    ],
    image: '/src/assets/images/bg_old_age_homes_bright_1796007457752.jpg',
    imageAlt: 'Warm intergenerational gathering sharing joyful moments at a senior care center',
    icon: CalendarHeart,
    steps: [
      {
        number: '01',
        title: 'Pick an Orphanage or Old Age Home',
        detail: 'Search local care homes near your city and check their community visit guidelines and urgent celebration needs.',
      },
      {
        number: '02',
        title: 'Choose Celebration Meals or Group Visits',
        detail: 'Sponsor festive meals, art supplies, or apply for group companionship events listed by the home.',
      },
      {
        number: '03',
        title: 'Include a Personal Dedication Note',
        detail: 'Add your occasion message when donating so caretakers and residents know the celebration is dedicated with love.',
      },
      {
        number: '04',
        title: 'Stay Connected Long-Term',
        detail: 'Leave feedback after your visit and keep supporting the same community home across seasons.',
      },
    ],
    safeguards: [
      'Respectful safeguarding rules ensure visits at orphanages and elder homes are pre-scheduled with staff.',
      'Transparent food and celebration sponsorship receipts track every rupee contributed.',
      'Care homes specify preferred timing and dietary requirements for resident safety.',
      'Verified contact details help families coordinate smoothly ahead of their special day.',
    ],
    whoItHelps: 'Senior citizens in old age homes, children in residential care, and families seeking meaningful celebrations.',
    primaryAction: { label: 'Explore Old Age Homes', route: { page: 'organizations', initialCategory: 'Old Age Homes' } },
    secondaryAction: { label: 'Sponsor a Celebration Gift', route: { page: 'donate' } },
  },
  'organizer-registrations': {
    id: 'organizer-registrations',
    title: 'Organizer Registrations',
    tagline: 'Onboard Your Verified Trust, Orphanage, or Old Age Home Onto GiveHope',
    summary:
      'Register your non-profit organization, submit verification records for admin review, launch fundraising campaigns, and recruit volunteers.',
    detailedExplanation: [
      'Charitable trusts, registered NGOs, orphanages, and elder care homes need reliable digital tools without losing focus on on-ground care. GiveHope provides verified organizers with a complete operational portal—from public profile management to campaign publishing and volunteer roster coordination.',
      'During onboarding, organizers submit their legal registration number, physical address, contact details, and masked bank settlement details. Once approved by platform administrators, your organization immediately becomes discoverable to donors and volunteers across the platform.',
    ],
    image: '/src/assets/images/campaign_medical_camp_1796002636618.jpg',
    imageAlt: 'Verified non-profit team organizing community healthcare and outreach operations',
    icon: ClipboardCheck,
    steps: [
      {
        number: '01',
        title: 'Create an Organizer Account',
        detail: 'Sign up under the Organizer role with your official organizational email and coordinator contact details.',
      },
      {
        number: '02',
        title: 'Submit Verification Profile & Bank Details',
        detail: 'Provide trust registration numbers, full street address, mission description, and verified bank details.',
      },
      {
        number: '03',
        title: 'Admin Compliance Review',
        detail: 'Platform admins audit your submission and approve it (or request additional clarification if needed).',
      },
      {
        number: '04',
        title: 'Launch Campaigns & Manage Volunteers',
        detail: 'Publish time-bound fundraising drives, post volunteer shifts, accept applicants, and monitor live inflows.',
      },
    ],
    safeguards: [
      'Multi-stage verification (Pending, Documents Required, Approved) protects donor trust.',
      'Campaigns undergo approval checks before public fundraising begins.',
      'Organizers gain real-time dashboards showing donor receipts and volunteer applicant details.',
      'Clear audit notes keep organizers informed at every stage of review.',
    ],
    whoItHelps: 'Registered NGOs, child care institutions, senior care homes, community clinics, and education trusts.',
    primaryAction: { label: 'Register as an Organizer', route: { page: 'auth-organizer', mode: 'register' } },
    secondaryAction: { label: 'Sign In to Organizer Portal', route: { page: 'auth-organizer', mode: 'signin' } },
  },
  'transparent-information': {
    id: 'transparent-information',
    title: 'Transparent Information',
    tagline: 'Open Metrics, Verified Identities, Public Campaign Progress & Audit Accountability',
    summary:
      'Inspect registration numbers, real-time campaign progress bars, masked bank verification, and verified community feedback before giving.',
    detailedExplanation: [
      'Trust is the foundation of sustainable generosity. GiveHope is engineered from the ground up so supporters never have to guess whether an organization is genuine or where funds are flowing. Public profiles display verified legal registration IDs, city locations, and masked payout bank accounts.',
      'In addition to organization-level verification, every fundraising campaign tracks live amounts raised against clearly stated target goals and beneficiary details. Donors also access visual analytics inside their personal dashboards showing donations over time, meals provided, and lives touched.',
    ],
    image: '/src/assets/images/campaign_clean_water_1796002635910.jpg',
    imageAlt: 'Clean community infrastructure project showing measurable real-world progress',
    icon: Eye,
    steps: [
      {
        number: '01',
        title: 'Inspect Registration & Bank Verification',
        detail: 'View registration numbers and masked bank account details on every approved organization page.',
      },
      {
        number: '02',
        title: 'Monitor Live Campaign Progress',
        detail: 'Track exact rupee totals raised, donor counts, beneficiary summaries, and campaign deadlines in real time.',
      },
      {
        number: '03',
        title: 'Verify Moderated Donor Feedback',
        detail: 'Read authentic reviews approved for clarity and genuineness before deciding where to give.',
      },
      {
        number: '04',
        title: 'Audit Personal Receipts & Analytics',
        detail: 'Review your full giving ledger, receipt numbers, and visual impact timeline from your Donor Dashboard.',
      },
    ],
    safeguards: [
      'Only Approved organizations and Active campaigns are visible to public visitors.',
      'Every successful transaction records an immutable receipt reference and timestamp.',
      'Admin governance monitors reviews, organization updates, and campaign milestones.',
      'Zero hidden platform surprises—clear status visibility across donors, volunteers, and organizers.',
    ],
    whoItHelps: 'Every donor, volunteer, auditor, and community stakeholder seeking accountable philanthropy.',
    primaryAction: { label: 'View Verified Organizations', route: { page: 'organizations' } },
    secondaryAction: { label: 'Read About Our Verification', route: { page: 'about' } },
  },
  'adoption-services': {
    id: 'adoption-services',
    title: 'Adoption Services',
    tagline: 'Ethical Child Welfare Support, Orphanage Transparency & Statutory Legal Guidance',
    summary:
      'Learn how GiveHope supports verified orphanages, child sponsorship, and guides prospective families toward official statutory adoption frameworks.',
    detailedExplanation: [
      'Child welfare requires the highest legal and ethical safeguards. GiveHope partners with verified orphanages and child care institutions to improve nutrition, schooling, healthcare, and safe living environments—while strictly upholding national child protection laws.',
      'In India, legal child adoption is governed exclusively by the Central Adoption Resource Authority (CARA) under the Juvenile Justice Act and never occurs through private commercial brokering. GiveHope uses this resource to connect caring families with verified orphanages for lawful child welfare support, educational sponsorships, and transparent guidance on official CARA adoption registration steps.',
    ],
    image: '/src/assets/images/bg_orphanages_bright_1796007457117.jpg',
    imageAlt: 'Children thriving in a verified residential care and learning center',
    icon: Users,
    steps: [
      {
        number: '01',
        title: 'Connect With Verified Orphanages',
        detail: 'Explore verified child care homes in our directory to understand their legal registration status and daily care standards.',
      },
      {
        number: '02',
        title: 'Understand Statutory Legal Requirements',
        detail: 'Review official eligibility guidelines and ensure any adoption journey strictly follows CARA (cara.wcd.gov.in) and State Adoption Agency rules.',
      },
      {
        number: '03',
        title: 'Support Through Sponsorship & Care',
        detail: 'While legal processes progress—or if you wish to help children stay educated—sponsor school kits, nutritious meals, or mentorship.',
      },
      {
        number: '04',
        title: 'Engage Safely With Home Coordinators',
        detail: 'Contact verified care home administrators directly for permitted visits, educational drives, or authorized welfare guidance.',
      },
    ],
    safeguards: [
      'GiveHope never brokers private adoptions and complies strictly with statutory child protection norms.',
      'All listed orphanages must complete identity, address, and registration verification.',
      'Visiting and volunteering at child care institutions follow staff-supervised safeguarding rules.',
      'Transparent support channels prioritize education, health, and emotional well-being of every child.',
    ],
    whoItHelps: 'Children in verified residential care, prospective adoptive families seeking lawful guidance, and child-welfare sponsors.',
    primaryAction: { label: 'Search Verified Orphanages', route: { page: 'organizations', initialCategory: 'Orphanages' } },
    secondaryAction: { label: 'Support Child Welfare Campaigns', route: { page: 'campaigns' } },
  },
};

export const FEATURE_TOPICS_ORDER: FeatureTopicId[] = [
  'direct-donations',
  'connect-organizations',
  'student-volunteering',
  'celebrate-bonds',
  'organizer-registrations',
  'transparent-information',
  'adoption-services',
];

interface FeatureDetailPageProps {
  topic: FeatureTopicId;
  onNavigate: (r: AppRoute) => void;
}

export function FeatureDetailPage({ topic, onNavigate }: FeatureDetailPageProps) {
  const detail = FEATURE_TOPIC_DETAILS[topic];
  const Icon = detail.icon;
  const otherTopics = FEATURE_TOPICS_ORDER.filter((id) => id !== topic);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      {/* Page Header Card over Full-Page Background */}
      <section className="glass-card rounded-3xl overflow-hidden">
        <div className="p-6 sm:p-10 border-b border-white/15">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#7DD3FC] mb-2">
            <Icon className="w-4 h-4" aria-hidden="true" />
            <span>GiveHope – Helping Hands Guide</span>
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-white tracking-tight text-balance">
            {detail.title}
          </h1>
          <p className="mt-2 text-base sm:text-lg text-[#D4DCE2] max-w-3xl">
            {detail.tagline}
          </p>
        </div>

        <div className="p-6 sm:p-10 space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-8 space-y-4">
              <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                Overview &amp; Detailed Explanation
              </h2>
              {detail.detailedExplanation.map((paragraph, idx) => (
                <p key={idx} className="text-[#D4DCE2] text-base leading-relaxed">
                  {paragraph}
                </p>
              ))}
            </div>

            <div className="lg:col-span-4 p-6 rounded-2xl bg-white/5 border border-white/15 space-y-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#16A9E0]">
                  Who It Helps
                </p>
                <p className="mt-1.5 text-sm text-[#D4DCE2] leading-relaxed">
                  {detail.whoItHelps}
                </p>
              </div>
              <div className="pt-4 border-t border-white/15 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => onNavigate(detail.primaryAction.route)}
                  className="w-full py-3 px-4 rounded-xl bg-[#16A9E0] hover:bg-[#078BC5] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-md transition-colors"
                >
                  {detail.primaryAction.label}
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate(detail.secondaryAction.route)}
                  className="w-full py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/20 border border-white/25 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                >
                  {detail.secondaryAction.label}
                </button>
              </div>
            </div>
          </div>

          {/* Step-by-Step How It Works */}
          <div className="pt-6 border-t border-white/15 space-y-5">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
              How {detail.title} Works
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              {detail.steps.map((step) => (
                <div
                  key={step.number}
                  className="p-5 rounded-2xl bg-[#101820]/60 border border-white/15 flex flex-col"
                >
                  <span className="font-mono text-sm font-bold text-[#16A9E0] tabular-nums">
                    {step.number}
                  </span>
                  <h3 className="mt-2 font-display text-base font-bold text-white">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-sm text-[#D4DCE2] leading-relaxed">
                    {step.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Safeguards & Standards */}
          <div className="pt-6 border-t border-white/15 space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#16A9E0]" aria-hidden="true" />
              <h2 className="font-display text-xl font-bold text-white">
                Verification &amp; Safeguards
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {detail.safeguards.map((item) => (
                <div
                  key={item}
                  className="flex items-start gap-3 p-4 rounded-xl bg-white/5 border border-white/15"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#16A9E0] shrink-0 mt-0.5" aria-hidden="true" />
                  <p className="text-sm text-[#D4DCE2] leading-relaxed">{item}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Explore Other Topics */}
      <section className="glass-card rounded-3xl p-6 sm:p-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-white">
              Explore More GiveHope Programs
            </h2>
            <p className="text-sm text-[#D4DCE2]">
              Select any topic below to view its complete guide.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate({ page: 'home' })}
            className="self-start sm:self-auto px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/25 text-white text-xs sm:text-sm font-semibold whitespace-nowrap"
          >
            Back to Homepage
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {otherTopics.map((otherId) => {
            const item = FEATURE_TOPIC_DETAILS[otherId];
            const ItemIcon = item.icon;
            return (
              <button
                key={otherId}
                type="button"
                onClick={() => onNavigate({ page: 'feature-detail', topic: otherId })}
                className="p-4 rounded-xl bg-white/5 hover:bg-white/15 border border-white/20 text-left flex items-center justify-between gap-3 transition-colors group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-white/10 border border-white/20 flex items-center justify-center text-white shrink-0">
                    <ItemIcon className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <span className="font-display text-sm font-semibold text-white truncate">
                    {item.title}
                  </span>
                </div>
                <ArrowRight className="w-4 h-4 text-[#D4DCE2] group-hover:text-white shrink-0" aria-hidden="true" />
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
