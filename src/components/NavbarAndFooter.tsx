import { useState } from 'react';
import { ArrowLeft, Menu, X, ShieldCheck, Mail, Phone, MapPin } from 'lucide-react';
import { AppRoute, User } from '../types/givehope';

interface NavbarProps {
  route: AppRoute;
  user: User | null;
  canGoBack: boolean;
  onBack: () => void;
  onNavigate: (r: AppRoute) => void;
  onSignOut: () => void;
}

export function GiveHopeLogoMark() {
  return (
    <svg
      width="38"
      height="38"
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0 drop-shadow-[0_2px_10px_rgba(22,169,224,0.45)]"
    >
      <defs>
        <linearGradient id="ghBadgeGrad" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0EA5E9" />
          <stop offset="55%" stopColor="#16A9E0" />
          <stop offset="100%" stopColor="#0369A1" />
        </linearGradient>
        <linearGradient id="ghHandGrad" x1="10" y1="18" x2="30" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#BAE6FD" />
        </linearGradient>
        <linearGradient id="ghSunGrad" x1="20" y1="7" x2="20" y2="23" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>
      {/* Glowing circular crest */}
      <circle cx="20" cy="20" r="18.5" fill="url(#ghBadgeGrad)" fillOpacity="0.92" stroke="#BAE6FD" strokeOpacity="0.65" strokeWidth="1.2" />
      <circle cx="20" cy="20" r="15.5" stroke="#FFFFFF" strokeOpacity="0.18" strokeWidth="0.8" strokeDasharray="2 2" />
      {/* Golden radiant hope spark above heart */}
      <path
        d="M20 7.2L21.1 10.1L24 11.2L21.1 12.3L20 15.2L18.9 12.3L16 11.2L18.9 10.1L20 7.2Z"
        fill="url(#ghSunGrad)"
      />
      {/* Central rising heart */}
      <path
        d="M20 25.5C20 25.5 13.6 21.6 13.6 17.2C13.6 15.2 15.1 13.7 17 13.7C18.2 13.7 19.3 14.3 20 15.3C20.7 14.3 21.8 13.7 23 13.7C24.9 13.7 26.4 15.2 26.4 17.2C26.4 21.6 20 25.5 20 25.5Z"
        fill="#FFFFFF"
      />
      {/* Left & right cradling helping hands */}
      <path
        d="M9.2 22.8C9.2 22.8 10.6 27.6 15.2 30.2C16.8 31.1 18.6 31.4 19.6 31.4V28.6C17.4 28.4 14.4 26.9 12.6 24.4C11.9 23.4 10.4 22.2 9.2 22.8Z"
        fill="url(#ghHandGrad)"
      />
      <path
        d="M30.8 22.8C30.8 22.8 29.4 27.6 24.8 30.2C23.2 31.1 21.4 31.4 20.4 31.4V28.6C22.6 28.4 25.6 26.9 27.4 24.4C28.1 23.4 29.6 22.2 30.8 22.8Z"
        fill="url(#ghHandGrad)"
      />
    </svg>
  );
}

export function Navbar({ route, user, canGoBack, onBack, onNavigate, onSignOut }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const isOrphanagesActive =
    route.page === 'organizations' &&
    (route.initialCategory ?? '').toLowerCase().includes('orphan');
  const isOldHomesActive =
    route.page === 'organizations' &&
    ((route.initialCategory ?? '').toLowerCase().includes('old') ||
      (route.initialCategory ?? '').toLowerCase().includes('elder'));

  const navItems: Array<{ label: string; target: AppRoute; active: boolean }> = [
    {
      label: 'Search Old Age Homes',
      target: { page: 'organizations', initialCategory: 'Old Age Homes' },
      active: isOldHomesActive,
    },
    {
      label: 'Search Orphanages',
      target: { page: 'organizations', initialCategory: 'Orphanages' },
      active: isOrphanagesActive,
    },
    {
      label: 'About Us',
      target: { page: 'about' },
      active: route.page === 'about',
    },
    {
      label: 'Contact',
      target: { page: 'contact' },
      active: route.page === 'contact',
    },
  ];

  const getDashboardRoute = (): AppRoute => {
    if (!user) return { page: 'choose-role' };
    if (user.role === 'donor') return { page: 'dashboard-donor' };
    if (user.role === 'volunteer') return { page: 'dashboard-volunteer' };
    if (user.role === 'organizer') return { page: 'dashboard-organizer' };
    return { page: 'dashboard-admin' };
  };

  const handleNav = (r: AppRoute) => {
    setMobileOpen(false);
    onNavigate(r);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#101820]/35 backdrop-blur-md border-b border-white/15">
      <div className="max-w-7xl mx-auto px-3 sm:px-5 lg:px-6 h-16 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 shrink-0">
          {canGoBack && (
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onBack();
              }}
              aria-label="Go back to previous page"
              title="Go back to previous page"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs sm:text-sm font-semibold text-white bg-transparent hover:bg-white/10 border border-white/20 hover:border-white/50 transition-colors shrink-0 min-h-[38px]"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Back</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => handleNav({ page: 'home' })}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus:outline-none rounded-md group"
          >
            <GiveHopeLogoMark />
            <span className="font-display text-lg font-extrabold tracking-tight text-white">
              Give<span className="text-[#7DD3FC]">Hope</span>
            </span>
          </button>
        </div>

        <nav className="hidden lg:flex items-center gap-1.5 xl:gap-2.5" aria-label="Main navigation">
          {navItems.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => handleNav(item.target)}
              className={`whitespace-nowrap shrink-0 px-2.5 xl:px-3.5 py-1.5 rounded-xl text-xs xl:text-sm font-medium transition-all border ${
                item.active
                  ? 'bg-white/10 border-white/60 text-white font-semibold'
                  : 'bg-transparent border-white/15 text-white/95 hover:text-white hover:bg-white/10 hover:border-white/45'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="hidden lg:flex items-center gap-2 shrink-0">
          {user ? (
            <>
              <button
                type="button"
                onClick={() => handleNav(getDashboardRoute())}
                className="px-4 py-1.5 text-xs xl:text-sm font-semibold text-white bg-[#16A9E0]/25 hover:bg-[#16A9E0]/45 border border-[#16A9E0] rounded-xl shadow-sm whitespace-nowrap shrink-0"
              >
                Dashboard
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className="px-3.5 py-1.5 text-xs xl:text-sm font-medium text-white bg-transparent hover:bg-white/15 border border-white/30 rounded-xl whitespace-nowrap shrink-0"
              >
                Sign Out
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => handleNav({ page: 'choose-role', intent: 'signin' })}
                className="px-4 xl:px-4.5 py-1.5 text-xs xl:text-sm font-semibold text-white bg-transparent hover:bg-white/10 rounded-full border-2 border-white/80 hover:border-white shadow-[0_0_12px_rgba(255,255,255,0.18)] transition-all whitespace-nowrap shrink-0"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => handleNav({ page: 'choose-role', intent: 'signup' })}
                className="px-4 xl:px-4.5 py-1.5 text-xs xl:text-sm font-semibold text-white bg-[#16A9E0]/20 hover:bg-[#16A9E0]/40 rounded-xl border border-[#16A9E0]/85 hover:border-[#7DD3FC] transition-all whitespace-nowrap shrink-0"
              >
                Sign Up
              </button>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen(!mobileOpen)}
          className="lg:hidden p-2 rounded-lg text-white hover:bg-white/10 min-w-[44px] min-h-[44px] flex items-center justify-center"
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="lg:hidden bg-[#101820]/96 backdrop-blur-lg border-b border-white/15 px-4 py-4 space-y-2 shadow-2xl">
          {navItems.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => handleNav(item.target)}
              className={`block w-full text-left px-3.5 min-h-[44px] text-sm font-medium rounded-xl border ${
                item.active
                  ? 'bg-white/15 text-white border-white/60 font-semibold'
                  : 'bg-transparent text-[#D4DCE2] border-white/15 hover:bg-white/10 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
          <div className="pt-3 border-t border-white/15 flex flex-col gap-2.5">
            {user ? (
              <>
                <button
                  type="button"
                  onClick={() => handleNav(getDashboardRoute())}
                  className="w-full px-4 min-h-[44px] text-sm font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl"
                >
                  Open Dashboard ({user.role})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onSignOut();
                  }}
                  className="w-full px-4 min-h-[44px] text-sm font-medium text-[#D4DCE2] bg-transparent hover:bg-white/15 border border-white/25 rounded-xl"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleNav({ page: 'choose-role', intent: 'signin' })}
                  className="w-full px-4 min-h-[44px] text-sm font-semibold text-white bg-transparent hover:bg-white/10 border-2 border-white/80 rounded-full"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => handleNav({ page: 'choose-role', intent: 'signup' })}
                  className="w-full px-4 min-h-[44px] text-sm font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl"
                >
                  Sign Up
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

interface FooterProps {
  onNavigate: (r: AppRoute) => void;
  onOpenPolicy: (policy: 'terms' | 'privacy' | 'donation') => void;
}

export function Footer({ onNavigate, onOpenPolicy }: FooterProps) {
  return (
    <footer className="bg-[#101820]/65 backdrop-blur-md text-[#D4DCE2] border-t border-white/15 mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          <div>
            <div className="flex items-center gap-2.5 mb-3">
              <GiveHopeLogoMark />
              <span className="font-display text-base font-bold text-white">GiveHope – Helping Hands</span>
            </div>
            <p className="text-sm text-[#D4DCE2]/85 leading-relaxed">
              A transparent donation and community volunteering platform connecting compassionate supporters with
              verified organizations across India.
            </p>
            <div className="mt-4 flex items-center gap-2 text-xs font-medium text-[#16A9E0]">
              <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Every public organization is document-verified</span>
            </div>
          </div>

          <div>
            <h3 className="font-display text-sm font-semibold text-white mb-3">Explore Platform</h3>
            <ul className="space-y-2 text-sm">
              <li>
                <button type="button" onClick={() => onNavigate({ page: 'organizations' })} className="hover:text-[#16A9E0] transition-colors">
                  Verified Organizations
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate({ page: 'campaigns' })} className="hover:text-[#16A9E0] transition-colors">
                  Active Campaigns
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate({ page: 'volunteer-public' })} className="hover:text-[#16A9E0] transition-colors">
                  Volunteer Opportunities
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate({ page: 'donate' })} className="hover:text-[#16A9E0] transition-colors">
                  Give a Helping Hand
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-sm font-semibold text-white mb-3">Policies &amp; Governance</h3>
            <ul className="space-y-2 text-sm">
              <li>
                <button type="button" onClick={() => onNavigate({ page: 'about' })} className="hover:text-[#16A9E0] transition-colors">
                  About Us
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onOpenPolicy('terms')} className="hover:text-[#16A9E0] transition-colors">
                  Terms and Conditions
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onOpenPolicy('privacy')} className="hover:text-[#16A9E0] transition-colors">
                  Privacy Policy
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onOpenPolicy('donation')} className="hover:text-[#16A9E0] transition-colors">
                  Donation &amp; Refund Policy
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate({ page: 'admin-login' })} className="text-[#D4DCE2]/75 hover:text-[#16A9E0] transition-colors">
                  Admin Console Access
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-sm font-semibold text-white mb-3">Contact Information</h3>
            <ul className="space-y-2.5 text-sm text-[#D4DCE2]/85">
              <li className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-[#16A9E0] shrink-0 mt-0.5" aria-hidden="true" />
                <span>24 Residency Road, Ashok Nagar, Bengaluru 560025</span>
              </li>
              <li className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#16A9E0] shrink-0" aria-hidden="true" />
                <a href="mailto:support@givehope.org" className="hover:text-[#16A9E0] transition-colors">
                  support@givehope.org
                </a>
              </li>
              <li className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-[#16A9E0] shrink-0" aria-hidden="true" />
                <span className="tabular-nums">+91 80 4900 2210</span>
              </li>
            </ul>
            <div className="mt-4 flex items-center gap-4 text-xs text-[#D4DCE2]/75">
              <button type="button" onClick={() => onNavigate({ page: 'contact' })} className="hover:text-[#16A9E0]">
                Contact &amp; FAQ
              </button>
              <span aria-hidden="true">·</span>
              <button type="button" onClick={() => onNavigate({ page: 'choose-role' })} className="hover:text-[#16A9E0]">
                Choose Your Role
              </button>
            </div>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-white/15 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#D4DCE2]/70">
          <p>© {new Date().getFullYear()} GiveHope – Helping Hands. All rights reserved.</p>
          <p>Transparent giving · Direct verified NGO bank settlement</p>
        </div>
      </div>
    </footer>
  );
}
