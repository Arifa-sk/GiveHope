import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight } from 'lucide-react';
import { formatInr } from '../lib/api';
import { AppRoute, DonationRecord } from '../types/givehope';

interface DonorImpactVisualsProps {
  donations: DonationRecord[];
  onNavigate: (r: AppRoute) => void;
}

interface TimelinePoint {
  dateKey: string;
  dateLabel: string;
  amount: number;
  cumulativeAmount: number;
  livesTouched: number;
  mealsProvided: number;
  cumulativeLives: number;
  cumulativeMeals: number;
  organizations: string[];
  giftCount: number;
}

interface CategoryImpactPoint {
  category: string;
  shortCategory: string;
  totalAmount: number;
  livesTouched: number;
  mealsProvided: number;
  donationsCount: number;
}

function estimateDonationImpact(amount: number, category?: string): { lives: number; meals: number } {
  const cat = (category || '').toLowerCase();
  if (cat.includes('food')) {
    return {
      lives: Math.max(1, Math.round(amount / 150)),
      meals: Math.max(1, Math.round(amount / 45)),
    };
  }
  if (cat.includes('orphan')) {
    return {
      lives: Math.max(1, Math.round(amount / 500)),
      meals: Math.max(1, Math.round(amount / 110)),
    };
  }
  if (cat.includes('elder') || cat.includes('old age')) {
    return {
      lives: Math.max(1, Math.round(amount / 600)),
      meals: Math.max(1, Math.round(amount / 120)),
    };
  }
  if (cat.includes('education')) {
    return {
      lives: Math.max(1, Math.round(amount / 450)),
      meals: Math.max(1, Math.round(amount / 250)),
    };
  }
  return {
    lives: Math.max(1, Math.round(amount / 400)),
    meals: Math.max(1, Math.round(amount / 200)),
  };
}

function formatShortInr(value: number): string {
  if (value >= 100000) {
    return `₹${(value / 100000).toFixed(1)}L`;
  }
  if (value >= 1000) {
    return `₹${Math.round(value / 1000)}k`;
  }
  return `₹${value}`;
}

function formatChartDate(dateStr: string): string {
  const parsed = new Date(dateStr.includes('T') ? dateStr : `${dateStr.replace(' ', 'T')}Z`);
  if (Number.isNaN(parsed.getTime())) return dateStr.slice(0, 10);
  return parsed.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

interface TooltipPayloadItem<T> {
  name?: string;
  value?: number;
  color?: string;
  payload?: T;
}

function TimelineCustomTooltip({
  active,
  payload,
  mode,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem<TimelinePoint>[];
  mode: 'cumulative' | 'daily' | 'impact';
}) {
  if (!active || !payload?.length || !payload[0]?.payload) return null;
  const pt = payload[0].payload;
  return (
    <div className="bg-[#15202B] border border-white/20 rounded-xl shadow-2xl px-3.5 py-2.5 text-xs text-[#D4DCE2] max-w-xs">
      <p className="font-display font-semibold text-white">{pt.dateLabel}</p>
      <div className="mt-1.5 space-y-1 tabular-nums">
        {mode === 'cumulative' && (
          <>
            <p className="flex items-center justify-between gap-4">
              <span className="text-[#D4DCE2]/80">Cumulative Total</span>
              <span className="font-semibold text-[#16A9E0]">{formatInr(pt.cumulativeAmount)}</span>
            </p>
            <p className="flex items-center justify-between gap-4">
              <span className="text-[#D4DCE2]/80">Contribution on Date</span>
              <span className="font-medium text-white">{formatInr(pt.amount)}</span>
            </p>
          </>
        )}
        {mode === 'daily' && (
          <>
            <p className="flex items-center justify-between gap-4">
              <span className="text-[#D4DCE2]/80">Amount Donated</span>
              <span className="font-semibold text-[#16A9E0]">{formatInr(pt.amount)}</span>
            </p>
            <p className="flex items-center justify-between gap-4">
              <span className="text-[#D4DCE2]/80">Running Total</span>
              <span className="font-medium text-white">{formatInr(pt.cumulativeAmount)}</span>
            </p>
          </>
        )}
        {mode === 'impact' && (
          <>
            <p className="flex items-center justify-between gap-4">
              <span className="text-[#D4DCE2]/80">Cumulative Lives Touched</span>
              <span className="font-semibold text-[#16A9E0]">{pt.cumulativeLives.toLocaleString('en-IN')}</span>
            </p>
            <p className="flex items-center justify-between gap-4">
              <span className="text-[#D4DCE2]/80">Cumulative Meals Provided</span>
              <span className="font-semibold text-amber-400">{pt.cumulativeMeals.toLocaleString('en-IN')}</span>
            </p>
          </>
        )}
      </div>
      {pt.organizations.length > 0 && (
        <p className="mt-2 pt-1.5 border-t border-white/10 text-[11px] text-[#D4DCE2]/80 truncate">
          {pt.organizations.join(', ')}
        </p>
      )}
    </div>
  );
}

function CategoryCustomTooltip({
  active,
  payload,
  mode,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem<CategoryImpactPoint>[];
  mode: 'amount' | 'impact';
}) {
  if (!active || !payload?.length || !payload[0]?.payload) return null;
  const pt = payload[0].payload;
  return (
    <div className="bg-[#15202B] border border-white/20 rounded-xl shadow-2xl px-3.5 py-2.5 text-xs text-[#D4DCE2]">
      <p className="font-display font-semibold text-white">{pt.category}</p>
      <div className="mt-1.5 space-y-1 tabular-nums">
        <p className="flex items-center justify-between gap-4">
          <span className="text-[#D4DCE2]/80">Total Contributed</span>
          <span className="font-semibold text-[#16A9E0]">{formatInr(pt.totalAmount)}</span>
        </p>
        <p className="flex items-center justify-between gap-4">
          <span className="text-[#D4DCE2]/80">Lives Touched</span>
          <span className="font-medium text-white">{pt.livesTouched.toLocaleString('en-IN')}</span>
        </p>
        <p className="flex items-center justify-between gap-4">
          <span className="text-[#D4DCE2]/80">Meals Provided</span>
          <span className="font-medium text-amber-400">{pt.mealsProvided.toLocaleString('en-IN')}</span>
        </p>
        {mode === 'impact' && (
          <p className="text-[11px] text-[#D4DCE2]/75 pt-1 border-t border-white/10">
            Across {pt.donationsCount} verified {pt.donationsCount === 1 ? 'donation' : 'donations'}
          </p>
        )}
      </div>
    </div>
  );
}

export function DonorImpactVisuals({ donations, onNavigate }: DonorImpactVisualsProps) {
  const [timelineMode, setTimelineMode] = useState<'cumulative' | 'daily' | 'impact'>('cumulative');
  const [categoryMode, setCategoryMode] = useState<'amount' | 'impact'>('amount');

  const analytics = useMemo(() => {
    const successful = donations
      .filter((d) => d.payment_status === 'Successful')
      .slice()
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());

    if (successful.length === 0) {
      return {
        hasData: false,
        totalDonated: 0,
        totalLivesTouched: 0,
        totalMealsProvided: 0,
        avgDonation: 0,
        causesCount: 0,
        timeline: [] as TimelinePoint[],
        categories: [] as CategoryImpactPoint[],
      };
    }

    const byDateMap = new Map<
      string,
      { amount: number; lives: number; meals: number; orgs: Set<string>; count: number; rawDate: string }
    >();
    const byCategoryMap = new Map<
      string,
      { totalAmount: number; lives: number; meals: number; count: number }
    >();

    let totalDonated = 0;
    let totalLivesTouched = 0;
    let totalMealsProvided = 0;

    for (const d of successful) {
      const amt = Number(d.amount) || 0;
      const category = d.organization_category?.trim() || 'Community Care';
      const { lives, meals } = estimateDonationImpact(amt, category);

      totalDonated += amt;
      totalLivesTouched += lives;
      totalMealsProvided += meals;

      const dateKey = (d.created_at || '').slice(0, 10) || 'Unknown';
      const existingDate = byDateMap.get(dateKey) || {
        amount: 0,
        lives: 0,
        meals: 0,
        orgs: new Set<string>(),
        count: 0,
        rawDate: d.created_at,
      };
      existingDate.amount += amt;
      existingDate.lives += lives;
      existingDate.meals += meals;
      existingDate.orgs.add(d.organization_name);
      existingDate.count += 1;
      byDateMap.set(dateKey, existingDate);

      const existingCat = byCategoryMap.get(category) || {
        totalAmount: 0,
        lives: 0,
        meals: 0,
        count: 0,
      };
      existingCat.totalAmount += amt;
      existingCat.lives += lives;
      existingCat.meals += meals;
      existingCat.count += 1;
      byCategoryMap.set(category, existingCat);
    }

    let runningAmount = 0;
    let runningLives = 0;
    let runningMeals = 0;
    const timeline: TimelinePoint[] = Array.from(byDateMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([dateKey, entry]) => {
        runningAmount += entry.amount;
        runningLives += entry.lives;
        runningMeals += entry.meals;
        return {
          dateKey,
          dateLabel: formatChartDate(entry.rawDate),
          amount: entry.amount,
          cumulativeAmount: runningAmount,
          livesTouched: entry.lives,
          mealsProvided: entry.meals,
          cumulativeLives: runningLives,
          cumulativeMeals: runningMeals,
          organizations: Array.from(entry.orgs),
          giftCount: entry.count,
        };
      });

    const categories: CategoryImpactPoint[] = Array.from(byCategoryMap.entries())
      .map(([cat, entry]) => ({
        category: cat,
        shortCategory: cat.length > 14 ? `${cat.slice(0, 13)}…` : cat,
        totalAmount: entry.totalAmount,
        livesTouched: entry.lives,
        mealsProvided: entry.meals,
        donationsCount: entry.count,
      }))
      .sort((a, b) => b.totalAmount - a.totalAmount);

    return {
      hasData: true,
      totalDonated,
      totalLivesTouched,
      totalMealsProvided,
      avgDonation: Math.round(totalDonated / successful.length),
      causesCount: categories.length,
      timeline,
      categories,
    };
  }, [donations]);

  if (!analytics.hasData) {
    return (
      <section
        aria-label="Donor giving and impact analytics"
        className="glass-card rounded-2xl p-8 text-center"
      >
        <h2 className="font-display text-lg font-bold text-white">Your Giving &amp; Community Impact</h2>
        <p className="mt-2 text-sm text-[#D4DCE2] max-w-lg mx-auto">
          Once you complete your first verified donation, this section will chart your contributions over time and
          estimate the lives touched and meals provided across causes.
        </p>
        <button
          type="button"
          onClick={() => onNavigate({ page: 'donate' })}
          className="mt-5 px-5 py-2.5 text-sm font-semibold text-white bg-[#16A9E0] hover:bg-[#078BC5] rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap"
        >
          Make Your First Donation
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </section>
    );
  }

  return (
    <section aria-label="Donor giving and impact analytics" className="space-y-6">
      {/* Impact Summary Strip */}
      <div className="glass-card rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-white">Your Estimated Community Impact</h2>
            <p className="text-xs text-[#D4DCE2]/80 mt-0.5">
              Calculated directly from your verified charitable transactions across active causes
            </p>
          </div>
          <span className="text-xs font-semibold text-[#16A9E0] tabular-nums whitespace-nowrap">
            {analytics.causesCount} {analytics.causesCount === 1 ? 'cause funded' : 'causes funded'}
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-white/15">
          <div className="p-5">
            <p className="text-xs font-medium text-[#D4DCE2]">Number of Lives Touched</p>
            <p className="mt-2 font-display text-2xl sm:text-3xl font-bold text-[#16A9E0] tabular-nums">
              {analytics.totalLivesTouched.toLocaleString('en-IN')}+
            </p>
            <p className="mt-1 text-xs text-[#D4DCE2]/75">Estimated beneficiaries reached</p>
          </div>
          <div className="p-5">
            <p className="text-xs font-medium text-[#D4DCE2]">Meals Provided</p>
            <p className="mt-2 font-display text-2xl sm:text-3xl font-bold text-amber-400 tabular-nums">
              {analytics.totalMealsProvided.toLocaleString('en-IN')}
            </p>
            <p className="mt-1 text-xs text-[#D4DCE2]/75">Nutritious servings funded</p>
          </div>
          <div className="p-5">
            <p className="text-xs font-medium text-[#D4DCE2]">Cumulative Giving</p>
            <p className="mt-2 font-display text-2xl sm:text-3xl font-bold text-white tabular-nums">
              {formatInr(analytics.totalDonated)}
            </p>
            <p className="mt-1 text-xs text-[#D4DCE2]/75">Verified INR contributions</p>
          </div>
          <div className="p-5">
            <p className="text-xs font-medium text-[#D4DCE2]">Average Contribution</p>
            <p className="mt-2 font-display text-2xl sm:text-3xl font-bold text-white tabular-nums">
              {formatInr(analytics.avgDonation)}
            </p>
            <p className="mt-1 text-xs text-[#D4DCE2]/75">Per successful transaction</p>
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 min-w-0 glass-card rounded-2xl p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div>
              <h3 className="font-display text-base font-bold text-white">Donation Activity Over Time</h3>
              <p className="text-xs text-[#D4DCE2]/80 mt-0.5">
                {timelineMode === 'cumulative'
                  ? 'Running total of your verified INR contributions'
                  : timelineMode === 'daily'
                  ? 'Verified donation amount on each contribution date'
                  : 'Cumulative lives touched and meals provided over time'}
              </p>
            </div>

            <div className="inline-flex items-center gap-1 p-1 bg-white/10 rounded-xl self-start sm:self-auto border border-white/10">
              {[
                { id: 'cumulative', label: 'Cumulative' },
                { id: 'daily', label: 'Per Gift' },
                { id: 'impact', label: 'Lives & Meals' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTimelineMode(opt.id as typeof timelineMode)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    timelineMode === opt.id
                      ? 'bg-[#16A9E0] text-white shadow-sm'
                      : 'text-[#D4DCE2] hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              {timelineMode === 'daily' ? (
                <BarChart data={analytics.timeline} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.12)" vertical={false} />
                  <XAxis
                    dataKey="dateLabel"
                    tick={{ fill: '#D4DCE2', fontSize: 12 }}
                    axisLine={{ stroke: 'rgba(255,255,255,0.2)' }}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={formatShortInr}
                    tick={{ fill: '#D4DCE2', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                    width={58}
                  />
                  <Tooltip content={<TimelineCustomTooltip mode={timelineMode} />} />
                  <Bar dataKey="amount" name="Amount (INR)" fill="#16A9E0" radius={[6, 6, 0, 0]} maxBarSize={44} />
                </BarChart>
              ) : timelineMode === 'impact' ? (
                <AreaChart data={analytics.timeline} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="givehopeMealsFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#F59E0B" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="givehopeLivesFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#16A9E0" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#16A9E0" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.12)" vertical={false} />
                  <XAxis
                    dataKey="dateLabel"
                    tick={{ fill: '#D4DCE2', fontSize: 12 }}
                    axisLine={{ stroke: 'rgba(255,255,255,0.2)' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: '#D4DCE2', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                    width={52}
                  />
                  <Tooltip content={<TimelineCustomTooltip mode={timelineMode} />} />
                  <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px', color: '#D4DCE2' }} />
                  <Area
                    type="monotone"
                    dataKey="cumulativeMeals"
                    name="Meals Provided"
                    stroke="#F59E0B"
                    strokeWidth={2}
                    fill="url(#givehopeMealsFill)"
                  />
                  <Area
                    type="monotone"
                    dataKey="cumulativeLives"
                    name="Lives Touched"
                    stroke="#16A9E0"
                    strokeWidth={2.5}
                    fill="url(#givehopeLivesFill)"
                  />
                </AreaChart>
              ) : (
                <AreaChart data={analytics.timeline} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="givehopeTotalFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#16A9E0" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#16A9E0" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.12)" vertical={false} />
                  <XAxis
                    dataKey="dateLabel"
                    tick={{ fill: '#D4DCE2', fontSize: 12 }}
                    axisLine={{ stroke: 'rgba(255,255,255,0.2)' }}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={formatShortInr}
                    tick={{ fill: '#D4DCE2', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                    width={58}
                  />
                  <Tooltip content={<TimelineCustomTooltip mode={timelineMode} />} />
                  <Area
                    type="monotone"
                    dataKey="cumulativeAmount"
                    name="Cumulative Total (INR)"
                    stroke="#16A9E0"
                    strokeWidth={2.5}
                    fill="url(#givehopeTotalFill)"
                    activeDot={{ r: 5, fill: '#16A9E0', stroke: '#FFFFFF', strokeWidth: 2 }}
                  />
                </AreaChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 min-w-0 glass-card rounded-2xl p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div>
              <h3 className="font-display text-base font-bold text-white">Giving &amp; Impact by Cause</h3>
              <p className="text-xs text-[#D4DCE2]/80 mt-0.5">
                {categoryMode === 'amount'
                  ? 'Total INR distributed across cause categories'
                  : 'Estimated lives touched and meals funded per cause'}
              </p>
            </div>

            <div className="inline-flex items-center gap-1 p-1 bg-white/10 rounded-xl self-start sm:self-auto border border-white/10">
              <button
                type="button"
                onClick={() => setCategoryMode('amount')}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  categoryMode === 'amount'
                    ? 'bg-[#16A9E0] text-white shadow-sm'
                    : 'text-[#D4DCE2] hover:text-white'
                }`}
              >
                Amount
              </button>
              <button
                type="button"
                onClick={() => setCategoryMode('impact')}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  categoryMode === 'impact'
                    ? 'bg-[#16A9E0] text-white shadow-sm'
                    : 'text-[#D4DCE2] hover:text-white'
                }`}
              >
                Impact
              </button>
            </div>
          </div>

          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={analytics.categories}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 4, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.12)" horizontal={false} />
                <XAxis
                  type="number"
                  tickFormatter={categoryMode === 'amount' ? formatShortInr : undefined}
                  tick={{ fill: '#D4DCE2', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="shortCategory"
                  width={96}
                  tick={{ fill: '#FFFFFF', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<CategoryCustomTooltip mode={categoryMode} />} />
                {categoryMode === 'amount' ? (
                  <Bar
                    dataKey="totalAmount"
                    name="Total Donated (INR)"
                    fill="#16A9E0"
                    radius={[0, 6, 6, 0]}
                    maxBarSize={28}
                  />
                ) : (
                  <>
                    <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '6px', color: '#D4DCE2' }} />
                    <Bar
                      dataKey="livesTouched"
                      name="Lives Touched"
                      fill="#16A9E0"
                      radius={[0, 4, 4, 0]}
                      maxBarSize={16}
                    />
                    <Bar
                      dataKey="mealsProvided"
                      name="Meals Provided"
                      fill="#F59E0B"
                      radius={[0, 4, 4, 0]}
                      maxBarSize={16}
                    />
                  </>
                )}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <p className="text-xs text-[#D4DCE2]/80">
        Impact estimates translate your verified contributions using cause benchmarks (e.g., ₹45 per warm meal in Food
        Relief, ₹450 per learner in Education, ₹500–₹600 per resident care unit in Orphanages and Elderly Care).
      </p>
    </section>
  );
}
