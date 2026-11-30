import { useEffect, useState } from 'react';
import { apiFetch, setAuthToken } from './lib/api';
import { AppRoute, AuthConfig, User, VolunteerApplicationDraft } from './types/givehope';
import { Footer, Navbar } from './components/NavbarAndFooter';
import { HomePage } from './pages/HomePage';
import {
  CampaignsDirectoryPage,
  OrganizationDetailPage,
  OrganizationsDirectoryPage,
  VolunteerOpportunityDetailPage,
  VolunteerPublicPage,
} from './pages/OrganizationsPages';
import {
  AdminLoginPage,
  ChooseRolePage,
  DonorAuthPage,
  OrganizerAuthPage,
  VolunteerAuthPage,
} from './pages/AuthFlowPages';
import { DonationPage } from './pages/DonationPage';
import { DonorDashboard, OrganizerDashboard, VolunteerDashboard } from './pages/Dashboards';
import { AdminDashboard } from './pages/AdminDashboard';
import { AboutUsPage, ContactPage, PolicyModal } from './pages/StaticAndContactPages';
import { FEATURE_TOPIC_DETAILS, FeatureDetailPage } from './pages/FeatureDetailPage';

function getPageBackground(
  route: AppRoute,
  orgCategoryHint?: string
): { src: string; alt: string } {
  switch (route.page) {
    case 'home':
      return {
        src: '/src/assets/images/givehope_hero_background_1796006021996.jpg',
        alt: 'Community members and volunteers joining hands together in warm golden light',
      };
    case 'organizations': {
      const cat = (orgCategoryHint ?? route.initialCategory ?? '').toLowerCase();
      if (cat.includes('old age') || cat.includes('elder')) {
        return {
          src: '/src/assets/images/bg_old_age_homes_bright_1796007457752.jpg',
          alt: 'Caregivers and families supporting elderly residents in a bright community home',
        };
      }
      if (cat.includes('orphan')) {
        return {
          src: '/src/assets/images/bg_orphanages_bright_1796007457117.jpg',
          alt: 'Smiling children learning and thriving inside a supportive care home',
        };
      }
      if (cat.includes('food')) {
        return {
          src: '/src/assets/images/org_food_relief_1796002636095.jpg',
          alt: 'Volunteers distributing warm meals and food supplies to local families',
        };
      }
      if (cat.includes('health') || cat.includes('medical')) {
        return {
          src: '/src/assets/images/campaign_medical_camp_1796002636618.jpg',
          alt: 'Community doctors and volunteers hosting a neighborhood medical care camp',
        };
      }
      if (cat.includes('educat')) {
        return {
          src: '/src/assets/images/org_education_kids_1796002635510.jpg',
          alt: 'Children studying and growing with supportive mentors',
        };
      }
      return {
        src: '/src/assets/images/bright_home_emotional_1796007457105.jpg',
        alt: 'Verified community organizations connecting warmly with supporters',
      };
    }
    case 'org-detail':
      return {
        src: '/src/assets/images/bright_home_emotional_1796007457105.jpg',
        alt: 'Verified community organization supporting local residents',
      };
    case 'about':
      return {
        src: '/src/assets/images/bg_about_mission_bright_1796007457942.jpg',
        alt: 'Volunteers and community partners working together in unity',
      };
    case 'feature-detail': {
      const detail = FEATURE_TOPIC_DETAILS[route.topic];
      return {
        src: detail.image,
        alt: detail.imageAlt,
      };
    }
    case 'contact':
      return {
        src: '/src/assets/images/bg_contact_support_bright_1796007458311.jpg',
        alt: 'Support team helping families, donors, and community organizers',
      };
    case 'choose-role':
    case 'auth-donor':
    case 'admin-login':
      return {
        src: '/src/assets/images/bg_auth_donate_bright_1796007458586.jpg',
        alt: 'Hands united in kindness and community support',
      };
    case 'auth-volunteer':
    case 'volunteer-public':
    case 'volunteer-opportunity':
      return {
        src: '/src/assets/images/hero_helping_hands_1796002634481.jpg',
        alt: 'Volunteers collaborating on neighborhood care initiatives',
      };
    case 'auth-organizer':
    case 'campaigns':
      return {
        src: '/src/assets/images/campaign_medical_camp_1796002636618.jpg',
        alt: 'Verified charitable organizers leading community campaigns',
      };
    case 'donate':
      return {
        src: '/src/assets/images/org_food_relief_1796002636095.jpg',
        alt: 'Warm community meal distribution and direct essential aid',
      };
    case 'dashboard-donor':
      return {
        src: '/src/assets/images/bg_auth_donate_bright_1796007458586.jpg',
        alt: 'Donor community impact and giving backdrop',
      };
    case 'dashboard-volunteer':
      return {
        src: '/src/assets/images/hero_helping_hands_1796002634481.jpg',
        alt: 'Volunteer community service backdrop',
      };
    case 'dashboard-organizer':
      return {
        src: '/src/assets/images/campaign_medical_camp_1796002636618.jpg',
        alt: 'Organizer campaign and outreach portal backdrop',
      };
    case 'dashboard-admin':
      return {
        src: '/src/assets/images/campaign_clean_water_1796002635910.jpg',
        alt: 'Transparent platform verification and community governance backdrop',
      };
  }
}

export default function App() {
  const [navState, setNavState] = useState<{ current: AppRoute; history: AppRoute[] }>({
    current: { page: 'home' },
    history: [],
  });
  const route = navState.current;
  const canGoBack = navState.history.length > 0 || route.page !== 'home';

  const [user, setUser] = useState<User | null>(null);
  const [authConfig, setAuthConfig] = useState<AuthConfig | null>(null);
  const [activePolicy, setActivePolicy] = useState<'terms' | 'privacy' | 'donation' | null>(null);
  const [volunteerDraft, setVolunteerDraft] = useState<VolunteerApplicationDraft | null>(null);
  const [orgCategoryHint, setOrgCategoryHint] = useState<string | undefined>(undefined);

  useEffect(() => {
    apiFetch<AuthConfig>('/api/auth/config')
      .then(setAuthConfig)
      .catch(() => {
        // Fallback if offline during startup
      });
  }, []);

  const navigate = (next: AppRoute) => {
    if (next.page === 'organizations') {
      setOrgCategoryHint(next.initialCategory);
    } else {
      setOrgCategoryHint(undefined);
    }
    setNavState((prev) => {
      if (JSON.stringify(prev.current) === JSON.stringify(next)) {
        return prev;
      }
      return {
        current: next,
        history: [...prev.history.slice(-29), prev.current],
      };
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goBack = () => {
    setNavState((prev) => {
      if (prev.history.length > 0) {
        const previous = prev.history[prev.history.length - 1];
        setOrgCategoryHint(previous.page === 'organizations' ? previous.initialCategory : undefined);
        return {
          current: previous,
          history: prev.history.slice(0, -1),
        };
      }
      if (prev.current.page !== 'home') {
        setOrgCategoryHint(undefined);
        return { current: { page: 'home' }, history: [] };
      }
      return prev;
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAuthSuccess = (loggedInUser: User, token: string, targetRoute: AppRoute) => {
    setAuthToken(token);
    setUser(loggedInUser);
    if (loggedInUser.role === 'volunteer' && volunteerDraft) {
      navigate({ page: 'volunteer-opportunity', opportunityId: volunteerDraft.opportunityId });
      return;
    }
    navigate(targetRoute);
  };

  const handleSignOut = () => {
    setAuthToken(null);
    setUser(null);
    setOrgCategoryHint(undefined);
    setNavState({ current: { page: 'home' }, history: [] });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const pageBg = getPageBackground(route, orgCategoryHint);

  const renderPage = () => {
    switch (route.page) {
      case 'home':
        return <HomePage onNavigate={navigate} />;
      case 'about':
        return <AboutUsPage onNavigate={navigate} />;
      case 'feature-detail':
        return <FeatureDetailPage topic={route.topic} onNavigate={navigate} />;
      case 'organizations':
        return (
          <OrganizationsDirectoryPage
            initialCategory={route.initialCategory}
            initialSearch={route.initialSearch}
            onCategoryChange={setOrgCategoryHint}
            onNavigate={navigate}
          />
        );
      case 'org-detail':
        return <OrganizationDetailPage orgId={route.orgId} user={user} onNavigate={navigate} />;
      case 'campaigns':
        return <CampaignsDirectoryPage onNavigate={navigate} />;
      case 'volunteer-public':
        return <VolunteerPublicPage user={user} onNavigate={navigate} />;
      case 'volunteer-opportunity':
        return (
          <VolunteerOpportunityDetailPage
            opportunityId={route.opportunityId}
            user={user}
            draft={volunteerDraft}
            onSaveDraft={setVolunteerDraft}
            onUserUpdated={setUser}
            onNavigate={navigate}
          />
        );
      case 'contact':
        return <ContactPage />;
      case 'choose-role':
        return <ChooseRolePage key={route.intent || 'signin'} intent={route.intent} onNavigate={navigate} />;
      case 'auth-volunteer':
        return (
          <VolunteerAuthPage
            key={route.mode || 'signin'}
            initialMode={route.mode}
            authConfig={authConfig}
            onAuthSuccess={handleAuthSuccess}
            onNavigate={navigate}
          />
        );
      case 'auth-donor':
        return (
          <DonorAuthPage
            key={route.mode || 'signin'}
            initialMode={route.mode}
            authConfig={authConfig}
            onAuthSuccess={handleAuthSuccess}
            onNavigate={navigate}
          />
        );
      case 'auth-organizer':
        return (
          <OrganizerAuthPage
            key={route.mode || 'signin'}
            initialMode={route.mode}
            authConfig={authConfig}
            onAuthSuccess={handleAuthSuccess}
            onNavigate={navigate}
          />
        );
      case 'admin-login':
        return <AdminLoginPage authConfig={authConfig} onAuthSuccess={handleAuthSuccess} onNavigate={navigate} />;
      case 'donate':
        return (
          <DonationPage
            initialOrgId={route.orgId}
            initialCampaignId={route.campaignId}
            user={user}
            onNavigate={navigate}
          />
        );
      case 'dashboard-donor':
        return user?.role === 'donor' ? (
          <DonorDashboard onUserUpdated={setUser} onNavigate={navigate} />
        ) : (
          <DonorAuthPage authConfig={authConfig} onAuthSuccess={handleAuthSuccess} onNavigate={navigate} />
        );
      case 'dashboard-volunteer':
        return user?.role === 'volunteer' ? (
          <VolunteerDashboard onUserUpdated={setUser} onNavigate={navigate} />
        ) : (
          <VolunteerAuthPage authConfig={authConfig} onAuthSuccess={handleAuthSuccess} onNavigate={navigate} />
        );
      case 'dashboard-organizer':
        return user?.role === 'organizer' ? (
          <OrganizerDashboard onSignOut={handleSignOut} />
        ) : (
          <OrganizerAuthPage authConfig={authConfig} onAuthSuccess={handleAuthSuccess} onNavigate={navigate} />
        );
      case 'dashboard-admin':
        return user?.role === 'admin' ? (
          <AdminDashboard />
        ) : (
          <AdminLoginPage authConfig={authConfig} onAuthSuccess={handleAuthSuccess} onNavigate={navigate} />
        );
    }
  };

  return (
    <div className="relative isolate min-h-screen flex flex-col bg-transparent text-white overflow-x-hidden">
      {/* Full-Width Photographic Backdrop Spanning Every Page */}
      <div aria-hidden="true" className="fixed inset-0 -z-10 pointer-events-none bg-[#101820]">
        <img
          key={pageBg.src}
          src={pageBg.src}
          alt={pageBg.alt}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center opacity-75 transition-opacity duration-500"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#101820]/50 via-[#101820]/45 to-[#101820]/65" />
      </div>

      <Navbar
        route={route}
        user={user}
        canGoBack={canGoBack}
        onBack={goBack}
        onNavigate={navigate}
        onSignOut={handleSignOut}
      />
      <main className="flex-1">
        <div
          key={`${route.page}-${route.page === 'organizations' ? route.initialCategory || '' : route.page === 'feature-detail' ? route.topic : ''}`}
          className="animate-fade-up"
        >
          {renderPage()}
        </div>
      </main>
      <Footer onNavigate={navigate} onOpenPolicy={setActivePolicy} />
      <PolicyModal policy={activePolicy} onClose={() => setActivePolicy(null)} />
    </div>
  );
}
