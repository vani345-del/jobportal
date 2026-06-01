import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import './jobs-dashboard.css';

/* ─── Types ─────────────────────────────────────────────────────────────── */
interface Classifications {
  h1BSponsored: number; sponsored: number; w2: number; c2C: number;
  contractJob: number; freelanceJob: number; primeVendor: number; staffing: number;
  startupJob: number; nonProfitJob: number; universityJob: number; government: number;
  contractToHire: number;
}
interface WorkModeCounts { remote: number; hybrid: number; onSite: number; fullTime: number; partTime: number; contract: number; internship: number; }
interface TokenStatusCounts { source: string; valid: number; invalid: number; unknown: number; total: number; }
interface ScheduledJob { id: string; name: string; jobType: string; scheduleType?: string; scheduleDailyTime?: string; scheduleIntervalHours?: number; nextRunAt?: string; lastScheduledRunAt?: string; }
interface LatestRun { runId: string; status: string; startedAt?: string; completedAt?: string; durationSeconds?: number; totalFetched: number; totalInserted: number; totalUpdated: number; totalSkipped: number; totalErrors: number; unitsProcessed: number; errorMessage?: string; }
interface HandlerStats { source: string; totalJobs: number; activeJobs: number; distinctCompanies: number; classifications: Classifications; workModes: WorkModeCounts; latestRun?: LatestRun | null; }
interface Overview { totalJobs: number; activeJobs: number; totalCompanies: number; newCompaniesInWindow: number; newCompanyWindowHours: number; distinctSources: number; classifications: Classifications; workModes: WorkModeCounts; jobsBySource: Record<string, number>; }
interface FetchRun { id: string; jobCategory: string; apiSource?: string; status: string; startedAt?: string; completedAt?: string; durationSeconds?: number; totalFetched: number; totalInserted: number; totalUpdated: number; totalSkipped: number; totalErrors: number; pagesFetched: number; errorMessage?: string; }

interface HandlerDef { key: string; source: string; jobType: string; label: string; group: 'ATS' | 'API' | 'Post';
  extraRuns?: { label: string; inputBody: string }[];
}
const HANDLERS: HandlerDef[] = [
  { key: 'leverjobs', source: 'Lever', jobType: 'LeverJobs', label: 'Lever', group: 'ATS' },
  { key: 'ashbyjobs', source: 'Ashby', jobType: 'AshbyJobs', label: 'Ashby', group: 'ATS' },
  { key: 'workdayjobs', source: 'Workday', jobType: 'WorkdayJobs', label: 'Workday', group: 'ATS' },
  { key: 'icimsjobs', source: 'iCIMS', jobType: 'IcimsJobs', label: 'iCIMS', group: 'ATS' },
  { key: 'bamboohrjobs', source: 'BambooHR', jobType: 'BambooHrJobs', label: 'BambooHR', group: 'ATS' },
  { key: 'recruiteejobs', source: 'Recruitee', jobType: 'RecruiteeJobs', label: 'Recruitee', group: 'ATS' },
  { key: 'greenhousejobs', source: 'Greenhouse', jobType: 'GreenhouseJobs', label: 'Greenhouse', group: 'ATS' },
  { key: 'adzunajobs', source: 'Adzuna', jobType: 'AdzunaJobs', label: 'Adzuna', group: 'API',
    extraRuns: [{ label: 'Contract', inputBody: '{"ContractType":"contract"}' }] },
  { key: 'governmentjobs', source: 'USAJobs', jobType: 'GovernmentJobs', label: 'Government', group: 'API' },
  { key: 'remoteoknobs', source: 'RemoteOK', jobType: 'RemoteOkJobs', label: 'RemoteOK', group: 'API' },
  { key: 'jobicyjobs', source: 'Jobicy', jobType: 'JobicyJobs', label: 'Jobicy', group: 'API' },
  { key: 'remotivejobs', source: 'Remotive', jobType: 'RemotiveJobs', label: 'Remotive', group: 'API' },
  { key: 'weworkremotelyjobs', source: 'WeWorkRemotely', jobType: 'WeWorkRemotelyJobs', label: 'WeWorkRemotely', group: 'API' },
  { key: 'startupjobs', source: 'TheMuse', jobType: 'StartupJobs', label: 'Startup', group: 'API' },
  { key: 'nonprofitjobs', source: 'TheMuse', jobType: 'NonProfitJobs', label: 'NonProfit', group: 'API' },
  { key: 'h1bsponorenrichment', source: '', jobType: 'H1BSponsorEnrichment', label: 'H1B Sponsor Enrichment', group: 'Post' },
  { key: 'companyenrichment', source: 'Enrichment', jobType: 'CompanyEnrichment', label: 'Company Enrichment', group: 'Post' },
  { key: 'reclassifyexisting', source: 'Reclassify', jobType: 'ReclassifyExisting', label: 'Reclassify Existing Jobs', group: 'Post' },
];
const RUN_ALL_DEF: HandlerDef = { key: 'runalljobs', source: '', jobType: 'RunAllJobs', label: 'Run All Jobs', group: 'Post' };

const FLAG_LABELS: [keyof Classifications, string][] = [
  ['h1BSponsored', 'H1B Sponsored'], ['sponsored', 'Sponsored'], ['w2', 'W2'], ['c2C', 'C2C'],
  ['contractJob', 'Contract'], ['contractToHire', 'Contract-to-Hire'], ['freelanceJob', '1099 / Freelance'], ['primeVendor', 'Prime Vendor'],
  ['staffing', 'Staffing'], ['startupJob', 'Startup'], ['nonProfitJob', 'Non-Profit'],
  ['universityJob', 'University'], ['government', 'Government'],
];
const WORKMODE_LABELS: [keyof WorkModeCounts, string][] = [
  ['remote', 'Remote'], ['hybrid', 'Hybrid'], ['onSite', 'On-Site'],
  ['fullTime', 'Full Time'], ['partTime', 'Part Time'], ['contract', 'Contract'], ['internship', 'Internship'],
];

const LOGO_URL = 'https://careerpanda.ai/assets/CareerPanda-final-logo-D0LqMvLu.png';
const API_BASE = (import.meta.env.VITE_BG_JOBS_API_URL || 'https://bg-job-production.up.railway.app').replace(/\/$/, '');
const AUTH_EMAIL = import.meta.env.VITE_BG_JOBS_EMAIL || '';
const AUTH_PASSWORD = import.meta.env.VITE_BG_JOBS_PASSWORD || '';
const PALETTE = ['#15a05a', '#2c6ecb', '#c98415', '#7c5cdb', '#df3f36', '#0f7342', '#34b3c9', '#e06aa0'];

const fmt = (n?: number) => (n ?? 0).toLocaleString('en-US');
const pct = (v: number, total: number) => (total > 0 ? `${((v / total) * 100).toFixed(1)}%` : '0%');
const camelKey = (k: string) => (k.length ? k[0].toLowerCase() + k.slice(1) : k);
function deepCamel(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(deepCamel);
  if (v && typeof v === 'object') { const o: Record<string, unknown> = {}; for (const [k, val] of Object.entries(v as Record<string, unknown>)) o[camelKey(k)] = deepCamel(val); return o; }
  return v;
}
function timeAgo(iso?: string): string {
  if (!iso) return '—'; const t = new Date(iso).getTime(); if (Number.isNaN(t)) return '—';
  const s = Math.max(0, Math.floor((Date.now() - t) / 1000)); if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60); if (m < 60) return `${m}m ago`; const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`; return `${Math.floor(h / 24)}d ago`;
}
function cadence(s: ScheduledJob): string {
  if (s.scheduleType === 'Daily') return `Daily ${(s.scheduleDailyTime ?? '').slice(0, 5)} UTC`;
  if (s.scheduleType === 'Interval') return `Every ${s.scheduleIntervalHours}h`;
  return s.scheduleType ?? '';
}
function statusPill(status?: string): string {
  switch ((status || '').toLowerCase()) {
    case 'completed': return 'pill pill-green';
    case 'running': case 'inprocess': return 'pill pill-blue';
    case 'failed': return 'pill pill-red';
    case 'cancelled': return 'pill pill-gray';
    default: return 'pill pill-amber';
  }
}
type Toast = { id: number; msg: string; kind: 'ok' | 'err' | '' };
type Tab = 'overview' | 'handlers' | 'tokens' | 'schedules' | 'runs' | 'reports';

/* ─── Donut chart (SVG, no deps) ────────────────────────────────────────── */
function Donut({ data, size = 150, thickness = 24 }: { data: { label: string; value: number; color: string }[]; size?: number; thickness?: number }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  const r = (size - thickness) / 2; const c = 2 * Math.PI * r; let off = 0;
  return (
    <div className="donut-wrap" style={{ width: size, height: size }}>
      <svg width={size} height={size}>
        <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#eef1ee" strokeWidth={thickness} />
          {total > 0 && data.map((d, i) => {
            const len = (d.value / total) * c;
            const seg = <circle key={i} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={d.color} strokeWidth={thickness} strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-off} strokeLinecap="butt" />;
            off += len; return seg;
          })}
        </g>
      </svg>
      <div className="donut-center"><div><div className="big">{fmt(total)}</div><div className="lbl">Total</div></div></div>
    </div>
  );
}

export default function JobDashboard() {
  /* ── Auth & connection (from env vars — no user input needed) ── */
  const [token, setToken] = useState<string>('');
  const [connState, setConnState] = useState<'idle' | 'connecting' | 'connected' | 'error'>('idle');
  const [connError, setConnError] = useState<string>('');

  /* ── Data ── */
  const [overview, setOverview] = useState<Overview | null>(null);
  const [handlers, setHandlers] = useState<HandlerStats[]>([]);
  const [tokenStats, setTokenStats] = useState<TokenStatusCounts[]>([]);
  const [tokensError, setTokensError] = useState<string>('');
  const [schedules, setSchedules] = useState<ScheduledJob[]>([]);
  const [runs, setRuns] = useState<FetchRun[]>([]);
  const [runsTotal, setRunsTotal] = useState<number>(0);
  const [runFilter, setRunFilter] = useState<string>('');
  const [runPage, setRunPage] = useState<number>(1);
  const RUN_PAGE_SIZE = 12;
  const [pollEnabled, setPollEnabled] = useState<boolean>(true);
  const [pollSeconds, setPollSeconds] = useState<number>(5);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [busy, setBusy] = useState<string>('');
  const [tab, setTab] = useState<Tab>('overview');
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [sched, setSched] = useState<HandlerDef | null>(null);
  const [schedKind, setSchedKind] = useState<'Daily' | 'Interval'>('Daily');
  const [schedDaily, setSchedDaily] = useState<string>('02:00');
  const [schedInterval, setSchedInterval] = useState<number>(6);

  const tokenRef = useRef(token); tokenRef.current = token;
  const filterRef = useRef(runFilter); filterRef.current = runFilter;
  const pageRef = useRef(runPage); pageRef.current = runPage;

  const pushToast = useCallback((msg: string, kind: Toast['kind'] = '') => {
    const id = Date.now() + Math.random(); setToasts(t => [...t, { id, msg, kind }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 4200);
  }, []);
  const buildUrl = (path: string) => API_BASE + path;

  /* ── Auth: email/password → Railway API token (from env vars, auto) ── */
  const getToken = useCallback(async (force = false): Promise<string> => {
    if (!force && tokenRef.current) return tokenRef.current;
    const res = await fetch(buildUrl('/api/auth/token'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ Email: AUTH_EMAIL, Password: AUTH_PASSWORD }),
    });
    if (!res.ok) throw new Error(`Auth failed (HTTP ${res.status})`);
    const data = deepCamel(await res.json()) as { accessToken?: string };
    const t = data.accessToken || ''; if (!t) throw new Error('No accessToken in response');
    tokenRef.current = t; setToken(t); return t;
  }, []);

  const authedFetch = useCallback(async (path: string, init?: RequestInit): Promise<Response> => {
    let t = tokenRef.current || (await getToken());
    const go = (tk: string) => fetch(buildUrl(path), { ...init, headers: { 'Content-Type': 'application/json', ...(init?.headers || {}), Authorization: `Bearer ${tk}` } });
    let res = await go(t); if (res.status === 401) { t = await getToken(true); res = await go(t); } return res;
  }, [getToken]);

  const getEntity = useCallback(async <T,>(path: string): Promise<T> => {
    const res = await authedFetch(path, { method: 'GET' });
    if (!res.ok) throw new Error(`GET ${path} → HTTP ${res.status}`);
    const body = deepCamel(await res.json()) as { entity?: unknown };
    return (body?.entity ?? body) as T;
  }, [authedFetch]);

  const refreshAll = useCallback(async (manual = false) => {
    setRefreshing(true);
    try {
      const ov = await getEntity<Overview>('/api/fetchjobs/stats/overview?newCompanyWindowHours=24');
      const hs = await getEntity<HandlerStats[]>('/api/fetchjobs/stats/byhandler');
      const runRes = await authedFetch(`/api/fetchjobs/runs?pageNumber=${pageRef.current}&pageSize=${RUN_PAGE_SIZE}` + (filterRef.current ? `&status=${encodeURIComponent(filterRef.current)}` : ''), { method: 'GET' });
      const runBody = deepCamel(await runRes.json()) as { entity?: FetchRun[]; totalRecords?: number };
      setOverview(ov); setHandlers(Array.isArray(hs) ? hs : []);
      setRuns(Array.isArray(runBody?.entity) ? runBody.entity : []); setRunsTotal(runBody?.totalRecords ?? 0);
      setConnState('connected'); setConnError(''); setLastUpdated(new Date());
      try { const ts = await getEntity<TokenStatusCounts[]>('/api/fetchjobs/stats/tokens'); setTokenStats(Array.isArray(ts) ? ts : []); setTokensError(''); }
      catch (e: unknown) { setTokenStats([]); setTokensError(e instanceof Error ? e.message : 'unavailable'); }
      try { const sc = await getEntity<ScheduledJob[]>('/api/job/schedules'); setSchedules(Array.isArray(sc) ? sc.filter(s => s.scheduleType && s.scheduleType !== 'None') : []); }
      catch { setSchedules([]); }
    } catch (e: unknown) { const msg = e instanceof Error ? e.message : String(e); setConnState('error'); setConnError(msg); if (manual) pushToast(msg, 'err'); }
    finally { setRefreshing(false); }
  }, [authedFetch, getEntity, pushToast]);

  /* ── Auto-connect on mount ── */
  const connect = useCallback(async () => {
    setConnState('connecting'); setConnError('');
    try { await getToken(true); await refreshAll(true); pushToast('Connected.', 'ok'); }
    catch (e: unknown) { const msg = e instanceof Error ? e.message : String(e); setConnState('error'); setConnError(msg); pushToast(msg, 'err'); }
  }, [getToken, refreshAll, pushToast]);

  useEffect(() => { void connect(); /* eslint-disable-next-line */ }, []);
  useEffect(() => { if (!pollEnabled || connState === 'error' || connState === 'idle') return; const id = setInterval(() => { void refreshAll(false); }, Math.max(2, pollSeconds) * 1000); return () => clearInterval(id); }, [pollEnabled, pollSeconds, connState, refreshAll]);
  useEffect(() => { if (connState === 'connected') void refreshAll(false); /* eslint-disable-next-line */ }, [runFilter, runPage]);

  const triggerCategory = useCallback(async (h: HandlerDef, inputBody: string = '{}', tag = '') => {
    const busyKey = tag ? `${h.key}:${tag}` : h.key;
    setBusy(busyKey);
    try {
      const r = await authedFetch(`/api/fetchjobs/${h.key}/run`, { method: 'POST', body: inputBody });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      pushToast(`Triggered ${h.label}${tag ? ` (${tag})` : ''}.`, 'ok');
      void refreshAll(false);
    } catch (e: unknown) { pushToast(`Trigger ${h.label} failed: ${e instanceof Error ? e.message : e}`, 'err'); }
    finally { setBusy(''); }
  }, [authedFetch, pushToast, refreshAll]);

  const triggerAll = useCallback(async () => { setBusy('all'); try { const r = await authedFetch('/api/fetchjobs/runalljobs/run', { method: 'POST', body: '{}' }); if (!r.ok) throw new Error(`HTTP ${r.status}`); pushToast('Triggered Run-All chain.', 'ok'); void refreshAll(false); } catch (e: unknown) { pushToast(`Run All failed: ${e instanceof Error ? e.message : e}`, 'err'); } finally { setBusy(''); } }, [authedFetch, pushToast, refreshAll]);
  const cancelRun = useCallback(async (taskId: string, label: string) => { setBusy(`cancel-${taskId}`); try { const r = await authedFetch(`/api/fetchjobs/cancel/${taskId}`, { method: 'POST' }); if (!r.ok) throw new Error(`HTTP ${r.status}`); pushToast(`Cancel requested for ${label}.`, 'ok'); void refreshAll(false); } catch (e: unknown) { pushToast(`Cancel failed: ${e instanceof Error ? e.message : e}`, 'err'); } finally { setBusy(''); } }, [authedFetch, pushToast, refreshAll]);
  const submitSchedule = useCallback(async () => {
    if (!sched) return; setBusy('schedule');
    try {
      let id = schedules.find(s => s.jobType.toLowerCase() === sched.jobType.toLowerCase())?.id;
      if (!id) { const cr = await authedFetch('/api/job/create', { method: 'POST', body: JSON.stringify({ name: `${sched.label} (scheduled)`, jobType: sched.jobType, description: '{}' }) }); const crb = deepCamel(await cr.json()) as { entity?: { id?: string } }; id = crb?.entity?.id; }
      if (!id) throw new Error('No template id'); const body = schedKind === 'Daily' ? { scheduleType: 'Daily', scheduleDailyTime: schedDaily } : { scheduleType: 'Interval', scheduleIntervalHours: schedInterval };
      const sr = await authedFetch(`/api/job/schedule/${id}`, { method: 'POST', body: JSON.stringify(body) }); if (!sr.ok) throw new Error(`HTTP ${sr.status}`);
      pushToast(`Scheduled ${sched.label}.`, 'ok'); setSched(null); void refreshAll(false);
    } catch (e: unknown) { pushToast(`Schedule failed: ${e instanceof Error ? e.message : e}`, 'err'); } finally { setBusy(''); }
  }, [sched, schedKind, schedDaily, schedInterval, schedules, authedFetch, pushToast, refreshAll]);
  const unschedule = useCallback(async (s: ScheduledJob) => { setBusy(`unsched-${s.id}`); try { const r = await authedFetch(`/api/job/schedule/${s.id}`, { method: 'DELETE' }); if (!r.ok) throw new Error(`HTTP ${r.status}`); pushToast(`Removed schedule.`, 'ok'); void refreshAll(false); } catch (e: unknown) { pushToast(`Unschedule failed: ${e instanceof Error ? e.message : e}`, 'err'); } finally { setBusy(''); } }, [authedFetch, pushToast, refreshAll]);

  const statBySource = useMemo(() => { const m = new Map<string, HandlerStats>(); for (const h of handlers) m.set(h.source.toLowerCase(), h); return m; }, [handlers]);
  const scheduleByJobType = useMemo(() => { const m = new Map<string, ScheduledJob>(); for (const s of schedules) m.set(s.jobType.toLowerCase(), s); return m; }, [schedules]);
  const jobsBySourceBars = useMemo(() => { const e = Object.entries(overview?.jobsBySource ?? {}).sort((a, b) => b[1] - a[1]); const max = e.reduce((mx, [, v]) => Math.max(mx, v), 0) || 1; return e.map(([k, v]) => ({ name: k, value: v, pct: Math.round((v / max) * 100) })); }, [overview]);
  const runsPages = Math.max(1, Math.ceil(runsTotal / RUN_PAGE_SIZE));

  const workDonut = useMemo(() => {
    const w = overview?.workModes;
    return [
      { label: 'Remote', value: w?.remote ?? 0, color: PALETTE[0] },
      { label: 'Hybrid', value: w?.hybrid ?? 0, color: PALETTE[1] },
      { label: 'On-Site', value: w?.onSite ?? 0, color: PALETTE[2] },
    ];
  }, [overview]);
  const sourceDonut = useMemo(() => jobsBySourceBars.slice(0, 8).map((b, i) => ({ label: b.name, value: b.value, color: PALETTE[i % PALETTE.length] })), [jobsBySourceBars]);

  /* CSV export */
  const exportCsv = useCallback(() => {
    if (!overview) return;
    const rows: string[][] = [['CareerPanda Jobs Report', new Date().toISOString()], [], ['Metric', 'Value'],
      ['Total Jobs', String(overview.totalJobs)], ['Active Jobs', String(overview.activeJobs)],
      ['Total Companies', String(overview.totalCompanies)], [`New Companies (${overview.newCompanyWindowHours}h)`, String(overview.newCompaniesInWindow)],
      ['Distinct Sources', String(overview.distinctSources)], []];
    rows.push(['Classification', 'Count']); FLAG_LABELS.forEach(([k, l]) => rows.push([l, String(overview.classifications?.[k] ?? 0)])); rows.push([]);
    rows.push(['Work Type', 'Count']); WORKMODE_LABELS.forEach(([k, l]) => rows.push([l, String(overview.workModes?.[k] ?? 0)])); rows.push([]);
    rows.push(['Source', 'Jobs', 'Companies', 'H1B', 'C2C', 'C2H', '1099', 'Contract', 'Remote']);
    handlers.forEach(h => rows.push([
        h.source, String(h.totalJobs), String(h.distinctCompanies),
        String(h.classifications?.h1BSponsored ?? 0),
        String(h.classifications?.c2C ?? 0),
        String(h.classifications?.contractToHire ?? 0),
        String(h.classifications?.freelanceJob ?? 0),
        String(h.classifications?.contractJob ?? 0),
        String(h.workModes?.remote ?? 0),
    ])); rows.push([]);
    rows.push(['ATS', 'Valid Tokens', 'Invalid', 'Unknown', 'Total']);
    tokenStats.forEach(t => rows.push([t.source, String(t.valid), String(t.invalid), String(t.unknown), String(t.total)]));
    const csv = rows.map(r => r.map(c => /[",\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const a = document.createElement('a'); a.href = url; a.download = `careerpanda-jobs-report-${new Date().toISOString().slice(0, 10)}.csv`; a.click(); URL.revokeObjectURL(url);
    pushToast('CSV exported.', 'ok');
  }, [overview, handlers, tokenStats, pushToast]);

  const cn = connState;
  const dotClass = cn === 'connected' ? 'ok' : cn === 'error' ? 'err' : cn === 'connecting' ? 'wait' : 'idle';
  const connLabel = cn === 'connected' ? 'Live' : cn === 'error' ? 'Error' : cn === 'connecting' ? 'Connecting' : 'Idle';
  const titles: Record<Tab, [string, string]> = {
    overview: ['Overview', 'Live totals across every source'],
    handlers: ['Handlers', 'Per-source counts, latest run & actions'],
    tokens: ['Board Tokens', 'Per-ATS token health'],
    schedules: ['Scheduled Jobs', 'Recurring job templates'],
    runs: ['Run History', 'Recent fetch runs'],
    reports: ['Reports', 'Exportable analytics summary'],
  };
  const total = overview?.totalJobs ?? 0;

  const NavItem = ({ id, ico, label, count }: { id: Tab; ico: string; label: string; count?: number }) => (
    <button className={`s-item ${tab === id ? 'active' : ''}`} onClick={() => setTab(id)}>
      <span className="ico">{ico}</span>{label}{count !== undefined && <span className="cnt">{fmt(count)}</span>}
    </button>
  );

  return (
    <>
      <DashboardNavbar />
      <div className="shell">
        {/* ── Sidebar ─────────────────────────────────────────────── */}
        <aside className="sidebar no-print">
          <div className="s-navlabel">Workspace</div>
          <nav className="s-nav">
            <NavItem id="overview" ico="📊" label="Overview" />
            <NavItem id="handlers" ico="🧩" label="Handlers" count={HANDLERS.length} />
            <NavItem id="tokens" ico="🎟️" label="Board Tokens" />
            <NavItem id="schedules" ico="🕘" label="Schedules" count={schedules.length} />
            <NavItem id="runs" ico="🗂️" label="Run History" count={runsTotal} />
          </nav>
          <div className="s-navlabel">Insights</div>
          <nav className="s-nav">
            <NavItem id="reports" ico="📈" label="Reports" />
          </nav>
          <div className="s-foot">
            <div className={`s-conn ${dotClass}`}><span className="dot" />{connLabel}</div>
            <div className="s-tok">{connError ? connError : token ? `${token.slice(0, 22)}…` : 'no token'}</div>
          </div>
        </aside>

        {/* ── Content ─────────────────────────────────────────────── */}
        <main className="content">
          <header className="header no-print">
            <div><div className="h-title">{titles[tab][0]}</div><div className="h-sub">{titles[tab][1]}</div></div>
            <div className="spacer" />
            <div className="controls">
              <label className="switch"><input type="checkbox" checked={pollEnabled} onChange={e => setPollEnabled(e.target.checked)} /> Auto</label>
              <div className="secbox"><input type="number" min={2} max={300} value={pollSeconds} onChange={e => setPollSeconds(Math.max(2, Number(e.target.value) || 5))} /><span className="small muted">s</span></div>
              <button className="iconbtn" title="Refresh now" onClick={() => void refreshAll(true)} disabled={refreshing}>{refreshing ? <span className="spin dark" /> : '↻'}</button>
              <span className="upd">{lastUpdated ? lastUpdated.toLocaleTimeString() : ''}</span>
              <button className="btn btn-ghost" onClick={() => { setSched(RUN_ALL_DEF); setSchedKind('Daily'); }}>🕐 Schedule All</button>
              <button className="btn btn-green" onClick={() => void triggerAll()} disabled={busy === 'all'}>{busy === 'all' ? <span className="spin" /> : '▶'} Run All</button>
            </div>
          </header>

          <div className="body">
            {/* KPIs (overview only) */}
            {tab === 'overview' && (
              <>
                <div className="kpis">
                  <div className="kpi accent"><div className="k-top"><span className="k-label">Total Jobs</span><span className="k-ico">💼</span></div><div className="k-value">{fmt(overview?.totalJobs)}</div><div className="k-sub">{fmt(overview?.activeJobs)} active</div></div>
                  <div className="kpi"><div className="k-top"><span className="k-label">Companies</span><span className="k-ico">🏢</span></div><div className="k-value">{fmt(overview?.totalCompanies)}</div><div className="k-sub">all sources</div></div>
                  <div className="kpi"><div className="k-top"><span className="k-label">New Companies</span><span className="k-ico">✨</span></div><div className="k-value">+{fmt(overview?.newCompaniesInWindow)}</div><div className="k-sub">last {overview?.newCompanyWindowHours ?? 24}h</div></div>
                  <div className="kpi"><div className="k-top"><span className="k-label">Sources</span><span className="k-ico">🌐</span></div><div className="k-value">{fmt(overview?.distinctSources)}</div><div className="k-sub">{schedules.length} scheduled</div></div>
                  <div className="kpi"><div className="k-top"><span className="k-label">H1B Sponsored</span><span className="k-ico">🛂</span></div><div className="k-value">{fmt(overview?.classifications?.h1BSponsored)}</div><div className="k-sub">{fmt(overview?.classifications?.government)} government</div></div>
                </div>
                <div className="cols2">
                  <div className="panel"><div className="panel-body"><h3 className="section-title"><span className="ico">●</span> Classifications</h3>
                    <div className="chipgrid">{FLAG_LABELS.map(([k, l]) => <div className="chip-stat" key={k}><span className="n">{l}</span><span className="v">{fmt(overview?.classifications?.[k])}</span></div>)}</div></div></div>
                  <div className="panel"><div className="panel-body"><h3 className="section-title"><span className="ico">●</span> Work Type</h3>
                    <div className="chipgrid">{WORKMODE_LABELS.map(([k, l]) => <div className="chip-stat" key={k}><span className="n">{l}</span><span className="v">{fmt(overview?.workModes?.[k])}</span></div>)}</div></div></div>
                </div>
                <div className="panel"><div className="panel-head"><h2>Jobs by Source</h2></div><div className="panel-body">
                  {jobsBySourceBars.length === 0 ? <div className="empty">No data.</div> : <div className="bars">{jobsBySourceBars.map(b => <div className="bar-row" key={b.name}><span className="small" style={{ textTransform: 'capitalize' }}>{b.name}</span><div className="bar-track"><div className="bar-fill" style={{ width: `${b.pct}%` }} /></div><span className="v small">{fmt(b.value)}</span></div>)}</div>}
                </div></div>
              </>
            )}

            {/* HANDLERS */}
            {tab === 'handlers' && (
              <div className="panel"><div className="table-wrap"><table>
                <thead><tr><th>Handler</th><th className="num">Jobs</th><th className="num">Companies</th><th className="num">H1B</th><th className="num">C2C</th><th className="num">C2H</th><th className="num">1099</th><th className="num">Contract</th><th className="num">Remote</th><th>Last Run</th><th>Status</th><th className="num">F/I/U/E</th><th className="right">Actions</th></tr></thead>
                <tbody>{HANDLERS.map(h => {
                  const s = h.source ? statBySource.get(h.source.toLowerCase()) : undefined; const lr = s?.latestRun;
                  const running = ['running', 'inprocess'].includes((lr?.status || '').toLowerCase()); const sc = scheduleByJobType.get(h.jobType.toLowerCase());
                  return (<tr key={h.key}>
                    <td className="src-name">{h.label} <span className="small muted">· {h.group}</span>{sc && <span className="pill pill-blue" style={{ marginLeft: 6 }}>🕐 {cadence(sc)}</span>}</td>
                    <td className="num">{s ? fmt(s.totalJobs) : '—'}</td><td className="num">{s ? fmt(s.distinctCompanies) : '—'}</td>
                    <td className="num">{s ? fmt(s.classifications?.h1BSponsored) : '—'}</td>
                    <td className="num">{s ? fmt(s.classifications?.c2C) : '—'}</td>
                    <td className="num">{s ? fmt(s.classifications?.contractToHire) : '—'}</td>
                    <td className="num">{s ? fmt(s.classifications?.freelanceJob) : '—'}</td>
                    <td className="num">{s ? fmt(s.classifications?.contractJob) : '—'}</td>
                    <td className="num">{s ? fmt(s.workModes?.remote) : '—'}</td>
                    <td className="small muted nowrap">{timeAgo(lr?.startedAt)}</td>
                    <td>{lr ? <span className={statusPill(lr.status)}><span className="dot" />{lr.status}</span> : <span className="muted small">no runs</span>}</td>
                    <td className="num small nowrap">{lr ? `${fmt(lr.totalFetched)}/${fmt(lr.totalInserted)}/${fmt(lr.totalUpdated)}/${fmt(lr.totalErrors)}` : '—'}</td>
                    <td><div className="row-actions"><button className="btn btn-green btn-sm" disabled={busy === h.key} onClick={() => void triggerCategory(h)}>{busy === h.key ? <span className="spin" /> : '▶'} Run</button>
                      {h.extraRuns?.map(x => (
                        <button key={x.label} className="btn btn-ghost btn-sm" title={`Trigger with ${x.inputBody}`}
                                disabled={busy === `${h.key}:${x.label}`}
                                onClick={() => void triggerCategory(h, x.inputBody, x.label)}>
                          {busy === `${h.key}:${x.label}` ? <span className="spin dark" /> : '▶'} {x.label}
                        </button>
                      ))}
                      {running && lr && <button className="btn btn-danger btn-sm" disabled={busy === `cancel-${lr.runId}`} onClick={() => void cancelRun(lr.runId, h.label)}>✖</button>}
                      <button className="btn btn-ghost btn-sm" title="Schedule" onClick={() => { setSched(h); setSchedKind('Daily'); }}>🕐</button></div></td>
                  </tr>);
                })}</tbody>
              </table></div></div>
            )}

            {/* TOKENS */}
            {tab === 'tokens' && (
              <div className="panel"><div className="table-wrap"><table>
                <thead><tr><th>Source</th><th className="num">Valid</th><th className="num">Invalid</th><th className="num">Unknown</th><th className="num">Total</th></tr></thead>
                <tbody>
                  {tokenStats.length === 0 && <tr><td colSpan={5} className="empty">{tokensError ? `Token stats unavailable (${tokensError}).` : 'No token data.'}</td></tr>}
                  {tokenStats.map(t => <tr key={t.source}><td className="src-name">{t.source}</td><td className="num" style={{ color: 'var(--green-700)' }}>{fmt(t.valid)}</td><td className="num" style={{ color: 'var(--red)' }}>{fmt(t.invalid)}</td><td className="num muted">{fmt(t.unknown)}</td><td className="num"><b>{fmt(t.total)}</b></td></tr>)}
                  {tokenStats.length > 0 && <tr className="totrow"><td>Total</td><td className="num">{fmt(tokenStats.reduce((s, t) => s + t.valid, 0))}</td><td className="num">{fmt(tokenStats.reduce((s, t) => s + t.invalid, 0))}</td><td className="num">{fmt(tokenStats.reduce((s, t) => s + t.unknown, 0))}</td><td className="num">{fmt(tokenStats.reduce((s, t) => s + t.total, 0))}</td></tr>}
                </tbody>
              </table></div></div>
            )}

            {/* SCHEDULES */}
            {tab === 'schedules' && (
              <div className="panel"><div className="table-wrap"><table>
                <thead><tr><th>Job</th><th>Cadence</th><th>Last Run</th><th>Next Run</th><th className="right">Action</th></tr></thead>
                <tbody>
                  {schedules.length === 0 && <tr><td colSpan={5} className="empty">No jobs scheduled. Use 🕐 on a handler or "Schedule All".</td></tr>}
                  {schedules.map(s => <tr key={s.id}><td className="src-name">{s.jobType}</td><td><span className="pill pill-blue">🕐 {cadence(s)}</span></td><td className="small muted nowrap">{s.lastScheduledRunAt ? new Date(s.lastScheduledRunAt).toLocaleString() : '—'}</td><td className="small muted nowrap">{s.nextRunAt ? new Date(s.nextRunAt).toLocaleString() : '—'}</td><td className="right"><button className="btn btn-danger btn-sm" disabled={busy === `unsched-${s.id}`} onClick={() => void unschedule(s)}>✖ Unschedule</button></td></tr>)}
                </tbody>
              </table></div></div>
            )}

            {/* RUNS */}
            {tab === 'runs' && (
              <div className="panel">
                <div className="panel-head"><div /><div className="panel-actions">
                  <select value={runFilter} onChange={e => { setRunPage(1); setRunFilter(e.target.value); }}><option value="">All statuses</option><option value="Running">Running</option><option value="Completed">Completed</option><option value="Failed">Failed</option><option value="Cancelled">Cancelled</option></select>
                  <button className="btn btn-ghost btn-sm" disabled={runPage <= 1} onClick={() => setRunPage(p => Math.max(1, p - 1))}>‹</button><span className="small muted nowrap">{runPage} / {runsPages}</span><button className="btn btn-ghost btn-sm" disabled={runPage >= runsPages} onClick={() => setRunPage(p => p + 1)}>›</button>
                </div></div>
                <div className="table-wrap"><table>
                  <thead><tr><th>Started</th><th>Category</th><th>Source</th><th>Status</th><th className="num">Fetched</th><th className="num">Inserted</th><th className="num">Updated</th><th className="num">Errors</th><th className="num">Dur(s)</th><th className="right">Action</th></tr></thead>
                  <tbody>
                    {runs.length === 0 && <tr><td colSpan={10} className="empty">No runs yet.</td></tr>}
                    {runs.map(r => { const running = (r.status || '').toLowerCase() === 'running'; return (<tr key={r.id}><td className="small nowrap">{r.startedAt ? new Date(r.startedAt).toLocaleString() : '—'}</td><td className="small">{r.jobCategory}</td><td className="small">{r.apiSource ?? '—'}</td><td><span className={statusPill(r.status)}><span className="dot" />{r.status}</span></td><td className="num">{fmt(r.totalFetched)}</td><td className="num">{fmt(r.totalInserted)}</td><td className="num">{fmt(r.totalUpdated)}</td><td className="num">{fmt(r.totalErrors)}</td><td className="num">{r.durationSeconds ?? '—'}</td><td className="right">{running ? <button className="btn btn-danger btn-sm" disabled={busy === `cancel-${r.id}`} onClick={() => void cancelRun(r.id, r.jobCategory)}>✖ Cancel</button> : <span className="muted small">—</span>}</td></tr>); })}
                  </tbody>
                </table></div>
              </div>
            )}

            {/* REPORTS */}
            {tab === 'reports' && (
              <div id="report-root">
                <div className="panel"><div className="panel-head">
                  <div className="report-meta"><h1>Jobs Operations Report</h1><span className="when">Generated {new Date().toLocaleString()}</span></div>
                  <div className="panel-actions no-print"><button className="btn btn-ghost" onClick={exportCsv}>⬇ Export CSV</button><button className="btn btn-dark" onClick={() => window.print()}>🖨 Print / PDF</button></div>
                </div>
                  <div className="panel-body">
                    <div className="rep-grid">
                      <div className="rep-stat"><div className="l">Total Jobs</div><div className="v" style={{ color: 'var(--green)' }}>{fmt(overview?.totalJobs)}</div></div>
                      <div className="rep-stat"><div className="l">Companies</div><div className="v">{fmt(overview?.totalCompanies)}</div></div>
                      <div className="rep-stat"><div className="l">New (24h)</div><div className="v">+{fmt(overview?.newCompaniesInWindow)}</div></div>
                      <div className="rep-stat"><div className="l">Sources</div><div className="v">{fmt(overview?.distinctSources)}</div></div>
                    </div>
                  </div>
                </div>

                <div className="cols2">
                  <div className="panel"><div className="panel-head"><h2>Work Mode Split</h2></div><div className="panel-body"><div className="chart-row">
                    <Donut data={workDonut} />
                    <div className="legend">{workDonut.map(d => <div className="li" key={d.label}><span className="sw" style={{ background: d.color }} />{d.label}<span className="lv">{fmt(d.value)}</span><span className="lp">{pct(d.value, workDonut.reduce((s, x) => s + x.value, 0))}</span></div>)}</div>
                  </div></div></div>
                  <div className="panel"><div className="panel-head"><h2>Jobs by Source</h2></div><div className="panel-body"><div className="chart-row">
                    <Donut data={sourceDonut} />
                    <div className="legend">{sourceDonut.map(d => <div className="li" key={d.label}><span className="sw" style={{ background: d.color }} /><span style={{ textTransform: 'capitalize' }}>{d.label}</span><span className="lv">{fmt(d.value)}</span><span className="lp">{pct(d.value, total)}</span></div>)}</div>
                  </div></div></div>
                </div>

                <div className="panel"><div className="panel-head"><h2>Classification Breakdown</h2></div><div className="table-wrap"><table>
                  <thead><tr><th>Classification</th><th className="num">Count</th><th className="num">% of Total</th></tr></thead>
                  <tbody>{FLAG_LABELS.map(([k, l]) => { const v = overview?.classifications?.[k] ?? 0; return <tr key={k}><td className="src-name">{l}</td><td className="num">{fmt(v)}</td><td className="num muted">{pct(v, total)}</td></tr>; })}</tbody>
                </table></div></div>

                <div className="panel"><div className="panel-head"><h2>Per-Source Summary</h2></div><div className="table-wrap"><table>
                  <thead><tr><th>Source</th><th className="num">Jobs</th><th className="num">Companies</th><th className="num">H1B</th><th className="num">C2C</th><th className="num">C2H</th><th className="num">1099</th><th className="num">Remote</th><th>Last Run</th></tr></thead>
                  <tbody>{handlers.length === 0 ? <tr><td colSpan={9} className="empty">No data.</td></tr> : handlers.map(h => <tr key={h.source}><td className="src-name">{h.source}</td><td className="num">{fmt(h.totalJobs)}</td><td className="num">{fmt(h.distinctCompanies)}</td><td className="num">{fmt(h.classifications?.h1BSponsored)}</td><td className="num">{fmt(h.classifications?.c2C)}</td><td className="num">{fmt(h.classifications?.contractToHire)}</td><td className="num">{fmt(h.classifications?.freelanceJob)}</td><td className="num">{fmt(h.workModes?.remote)}</td><td className="small muted">{h.latestRun ? `${h.latestRun.status} · ${timeAgo(h.latestRun.startedAt)}` : '—'}</td></tr>)}</tbody>
                </table></div></div>
              </div>
            )}
          </div>
        </main>

        {/* Schedule modal */}
        {sched && (
          <div className="backdrop no-print" onClick={() => setSched(null)}>
            <div className="modal" onClick={e => e.stopPropagation()}>
              <h3>Schedule · {sched.label}</h3><div className="desc">Recurring template (Hangfire). Times are UTC.</div>
              <div className="field"><label>Type</label><select value={schedKind} onChange={e => setSchedKind(e.target.value as 'Daily' | 'Interval')}><option value="Daily">Daily at a fixed time</option><option value="Interval">Every N hours</option></select></div>
              {schedKind === 'Daily' ? <div className="field"><label>Time (UTC)</label><input type="time" value={schedDaily} onChange={e => setSchedDaily(e.target.value)} /></div>
                : <div className="field"><label>Interval (hours)</label><select value={schedInterval} onChange={e => setSchedInterval(Number(e.target.value))}>{[1, 2, 3, 4, 6, 8, 12, 24].map(h => <option key={h} value={h}>{h}</option>)}</select></div>}
              <div className="foot"><button className="btn btn-ghost" onClick={() => setSched(null)}>Cancel</button><button className="btn btn-green" disabled={busy === 'schedule'} onClick={() => void submitSchedule()}>{busy === 'schedule' ? <span className="spin" /> : '🕐'} Save</button></div>
            </div>
          </div>
        )}

        <div className="toasts no-print">{toasts.map(t => <div key={t.id} className={`toast ${t.kind}`}>{t.msg}</div>)}</div>
      </div>
    </>
  );
}
