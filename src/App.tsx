import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  X,
} from 'lucide-react';
import { ConflictCheckPanel } from './components/ConflictCheckPanel';
import { DisruptionPanel } from './components/DisruptionPanel';
import { FacultyPortal } from './components/FacultyPortal';
import { HistoryView } from './components/HistoryView';
import { LeaveRequestsView } from './components/LeaveRequestsView';
import { LoginPage } from './components/LoginPage';
import { MainMenu } from './components/MainMenu';
import { NoticeCard } from './components/NoticeCard';
import { ProfileMenu } from './components/ProfileMenu';
import { ResourceMatrix } from './components/ResourceMatrix';
import { SettingsView } from './components/SettingsView';
import { SwitchAdminModal } from './components/SwitchAdminModal';
import { TimetableTable } from './components/TimetableTable';
import { TopNav } from './components/TopNav';
import {
  COLLEGE_INFO,
  createInitialTimetable,
  formatRoomDisplay,
} from './data/initialData';
import { validateTimetable } from './lib/clashDetection';
import { runLocalFallbackParser } from './lib/fallbackParser';
import { analyzeLeaveImpact } from './lib/leaveAnalysis';
import {
  detectBackendAndAuthStatus,
  getLocalAuthStatus,
  isJsonResponse,
  localDecideLeaveRequest,
  localGetLeaveRequests,
  localSubmitLeaveRequest,
} from './lib/localAuthStore';
import { resolveDisruption } from './lib/resolutionEngine';
import {
  AdminUser,
  AnalysisResponse,
  AuthStatusResponse,
  DisruptionConstraint,
  LeaveImpactAnalysis,
  LeaveRequest,
  NavSection,
  ResolutionHistoryItem,
  TimetableEntry,
} from './types/timetable';

interface BannerNotification {
  kind: 'success' | 'warning' | 'error';
  title: string;
  detail: string;
}

const SECTION_TITLES: Record<NavSection, { title: string; subtitle: string }> = {
  menu: {
    title: 'Main Menu',
    subtitle: `${COLLEGE_INFO.date} · ${COLLEGE_INFO.department} · ${COLLEGE_INFO.college}`,
  },
  dashboard: {
    title: 'Timetable Operations Dashboard',
    subtitle: `${COLLEGE_INFO.date} · ${COLLEGE_INFO.department} · ${COLLEGE_INFO.college}`,
  },
  timetable: {
    title: "Today's Timetable",
    subtitle: `${COLLEGE_INFO.date} · Live schedule and resource availability matrix`,
  },
  disruption: {
    title: 'Disruption Centre',
    subtitle: 'Natural-language disruption analysis and deterministic clash-free rescheduling',
  },
  leaves: {
    title: 'Leave Requests',
    subtitle: 'Review faculty & teacher absence requests, crucial-day alerts, and automatic substitutes',
  },
  history: {
    title: 'Resolution History',
    subtitle: 'Complete audit trail of applied timetable changes and generated notices',
  },
  settings: {
    title: 'Settings',
    subtitle: 'Institution details, registered resources, and AI parsing service status',
  },
};

export default function App() {
  const [authLoading, setAuthLoading] = useState(true);
  const [backendAvailable, setBackendAvailable] = useState(true);
  const [authMode, setAuthMode] = useState<'env_passcode' | 'setup_required' | 'login'>('setup_required');
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [switchModalOpen, setSwitchModalOpen] = useState(false);

  const [activeSection, setActiveSection] = useState<NavSection>('menu');

  const [timetable, setTimetable] = useState<TimetableEntry[]>(() => createInitialTimetable());
  const [constraints, setConstraints] = useState<DisruptionConstraint[]>([]);
  const [history, setHistory] = useState<ResolutionHistoryItem[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);

  const [messageInput, setMessageInput] = useState('');
  const [isAnalysing, setIsAnalysing] = useState(false);
  const [lastAnalysis, setLastAnalysis] = useState<AnalysisResponse | null>(null);
  const [banner, setBanner] = useState<BannerNotification | null>(null);
  const [geminiConfigured, setGeminiConfigured] = useState<boolean | null>(null);

  const fetchLeaveRequests = async (
    token: string | null,
    user: AdminUser | null,
    useBackend: boolean
  ) => {
    if (!token || !user) {
      setLeaveRequests([]);
      return;
    }
    if (!useBackend) {
      setLeaveRequests(localGetLeaveRequests(user));
      return;
    }
    try {
      const res = await fetch('/api/leave-requests', {
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      });
      if (!isJsonResponse(res) || res.status === 404 || res.status === 405) {
        setLeaveRequests(localGetLeaveRequests(user));
        return;
      }
      if (!res.ok) return;
      const data = (await res.json()) as { requests?: LeaveRequest[] };
      if (Array.isArray(data.requests)) {
        setLeaveRequests(data.requests);
      }
    } catch {
      setLeaveRequests(localGetLeaveRequests(user));
    }
  };

  useEffect(() => {
    let active = true;

    detectBackendAndAuthStatus().then(({ backendAvailable: ok, geminiConfigured: hasGemini, authStatus }) => {
      if (!active) return;
      setBackendAvailable(ok);
      setGeminiConfigured(hasGemini);
      setAuthMode(authStatus.mode);
      if (authStatus.session) setAdminUser(authStatus.session);
      setAuthLoading(false);
    });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    void fetchLeaveRequests(authToken, adminUser, backendAvailable);
  }, [authToken, adminUser, backendAvailable]);

  const handleAuthenticated = (token: string, admin: AdminUser) => {
    setAuthToken(token);
    setAdminUser(admin);
    setAuthError(null);
    setActiveSection('menu');
    setAuthMode((prev) => (prev === 'setup_required' ? 'login' : prev));
  };

  const handleSignOut = async () => {
    if (authToken && backendAvailable) {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      }).catch(() => {});
    }
    setAuthToken(null);
    setAdminUser(null);
    setLeaveRequests([]);
    setSwitchModalOpen(false);
    setBanner(null);

    if (!backendAvailable) {
      setAuthMode(getLocalAuthStatus().mode);
      return;
    }

    fetch('/api/auth/status', { headers: { Accept: 'application/json' } })
      .then((res) => {
        if (!isJsonResponse(res)) {
          setBackendAvailable(false);
          setAuthMode(getLocalAuthStatus().mode);
          return null;
        }
        return res.json();
      })
      .then((data: AuthStatusResponse | null) => {
        if (data?.mode) setAuthMode(data.mode);
      })
      .catch(() => {
        setBackendAvailable(false);
        setAuthMode(getLocalAuthStatus().mode);
      });
  };

  const handleSwitchedAdmin = (token: string, admin: AdminUser) => {
    setAuthToken(token);
    setAdminUser(admin);
    setAuthError(null);
    setActiveSection('menu');
    setBanner({
      kind: 'success',
      title: `Switched profile to ${admin.name} (${admin.role})`,
      detail: `Now signed in as ${admin.email}. All current timetable updates and leave requests remain intact.`,
    });
  };

  const handleAccountCreated = (created: AdminUser) => {
    setBanner({
      kind: 'success',
      title: `Created ${created.role} account for ${created.name}`,
      detail: `They can now sign in with ${created.email}${created.facultyName ? ` (linked to ${created.facultyName} Sir)` : ''}.`,
    });
  };

  const handleSubmitLeaveRequest = async (payload: {
    facultyName: string;
    date: string;
    fromHour: number;
    untilHour: number;
    reason: string;
  }): Promise<string | null> => {
    if (!authToken || !adminUser) return 'Your session expired. Please sign in again.';

    const submitLocal = () => {
      const localRes = localSubmitLeaveRequest(adminUser, payload);
      if (!localRes.ok) return localRes.error;
      setLeaveRequests((prev) => [localRes.request, ...prev]);
      return null;
    };

    if (!backendAvailable) {
      return submitLocal();
    }

    try {
      const res = await fetch('/api/leave-requests', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      });
      if (!isJsonResponse(res) || res.status === 404 || res.status === 405) {
        return submitLocal();
      }
      const data = (await res.json().catch(() => ({}))) as {
        request?: LeaveRequest;
        error?: string;
      };
      if (!res.ok || !data.request) {
        return data.error || 'Could not submit leave request.';
      }
      setLeaveRequests((prev) => [data.request!, ...prev]);
      return null;
    } catch {
      return submitLocal();
    }
  };

  const handleDecideLeave = async (
    request: LeaveRequest,
    decision: 'approved' | 'rejected',
    adminNote: string,
    impact: LeaveImpactAnalysis
  ) => {
    if (!authToken || !adminUser) return;

    let savedRequest: LeaveRequest | null = null;

    if (!backendAvailable) {
      const localRes = localDecideLeaveRequest(adminUser, request.id, {
        decision,
        adminNote,
        isCrucialDay: impact.isCrucialDay,
        resolutionSummary: impact.proposals,
      });
      if (!localRes.ok) {
        setBanner({
          kind: 'error',
          title: 'Could not save decision',
          detail: localRes.error,
        });
        return;
      }
      savedRequest = localRes.request;
    } else {
      try {
        const res = await fetch(`/api/leave-requests/${encodeURIComponent(request.id)}/decision`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({
            decision,
            adminNote,
            isCrucialDay: impact.isCrucialDay,
            resolutionSummary: impact.proposals,
          }),
        });
        if (!isJsonResponse(res) || res.status === 404 || res.status === 405) {
          const localRes = localDecideLeaveRequest(adminUser, request.id, {
            decision,
            adminNote,
            isCrucialDay: impact.isCrucialDay,
            resolutionSummary: impact.proposals,
          });
          if (!localRes.ok) {
            setBanner({
              kind: 'error',
              title: 'Could not save decision',
              detail: localRes.error,
            });
            return;
          }
          savedRequest = localRes.request;
        } else {
          const data = (await res.json().catch(() => ({}))) as {
            request?: LeaveRequest;
            error?: string;
          };
          if (!res.ok || !data.request) {
            setBanner({
              kind: 'error',
              title: 'Could not save decision',
              detail: data.error || 'Please try again.',
            });
            return;
          }
          savedRequest = data.request;
        }
      } catch {
        const localRes = localDecideLeaveRequest(adminUser, request.id, {
          decision,
          adminNote,
          isCrucialDay: impact.isCrucialDay,
          resolutionSummary: impact.proposals,
        });
        if (!localRes.ok) {
          setBanner({
            kind: 'error',
            title: 'Network error',
            detail: 'Could not send decision to the server.',
          });
          return;
        }
        savedRequest = localRes.request;
      }
    }

    setLeaveRequests((prev) =>
      prev.map((item) => (item.id === savedRequest!.id ? savedRequest! : item))
    );

    if (decision === 'approved') {
      const result = resolveDisruption(
        timetable,
        constraints,
        {
          resource: request.facultyName,
          resourceType: 'faculty',
          unavailableFrom: String(request.fromHour),
          unavailableUntil: String(request.untilHour),
          affectedClasses: impact.proposals.map((p) => p.className),
        },
        `Approved leave for ${request.facultyName} Sir (${request.timeLabel}): ${request.reason}`,
        'local_fallback'
      );
      setTimetable(result.timetable);
      setConstraints(result.constraints);
      setHistory((prev) => [result.historyItem, ...prev]);

      if (impact.isCrucialDay) {
        setBanner({
          kind: 'error',
          title: `Approved leave for ${request.facultyName} Sir with unresolved class(es)`,
          detail: 'No substitute teacher was available on this crucial day. Affected classes are highlighted in red.',
        });
      } else {
        setBanner({
          kind: 'success',
          title: `Approved leave for ${request.facultyName} Sir & updated timetable`,
          detail:
            impact.proposals.length > 0
              ? impact.proposals
                  .map((p) => `${p.className} ${p.subject} → ${p.substituteFaculty}`)
                  .join(' · ')
              : 'No classes were affected during this window.',
        });
      }
    } else {
      setBanner({
        kind: 'warning',
        title: `Rejected leave request for ${request.facultyName} Sir`,
        detail: adminNote || 'No timetable changes were applied.',
      });
    }
  };

  const validation = useMemo(() => validateTimetable(timetable), [timetable]);
  const modifiedCount = useMemo(
    () => timetable.filter((entry) => entry.status === 'modified').length,
    [timetable]
  );
  const unresolvedCount = useMemo(
    () => timetable.filter((entry) => entry.status === 'unresolved').length,
    [timetable]
  );

  const latestHistoryItem = history[0] ?? null;

  const handleResetDemo = () => {
    setTimetable(createInitialTimetable());
    setConstraints([]);
    setHistory([]);
    setMessageInput('');
    setLastAnalysis(null);
    setBanner({
      kind: 'success',
      title: 'Demo reset to initial timetable',
      detail: 'All 4 scheduled classes restored, disruptions cleared, and zero conflicts verified.',
    });
  };

  const handleAnalyse = async (customMessage?: string) => {
    const query = (customMessage ?? messageInput).trim();
    if (!query || isAnalysing) return;

    setIsAnalysing(true);
    setBanner(null);

    let analysisResult: AnalysisResponse;

    if (!backendAvailable) {
      analysisResult = runLocalFallbackParser(
        query,
        timetable,
        'Running in static browser mode (no backend server); parsed using local fallback parser.'
      );
    } else {
      try {
        const response = await fetch('/api/analyze-disruption', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
          },
          body: JSON.stringify({
            message: query,
            timetable,
          }),
        });

        if (!isJsonResponse(response) || response.status === 404 || response.status === 405) {
          analysisResult = runLocalFallbackParser(
            query,
            timetable,
            'Backend API endpoint not found on this host; switched to local fallback parser.'
          );
        } else if (response.status === 401) {
          setIsAnalysing(false);
          setAuthToken(null);
          setAdminUser(null);
          setAuthError('Your session expired. Please sign in again.');
          return;
        } else if (response.ok) {
          const data = (await response.json()) as AnalysisResponse;
          analysisResult = data;
        } else {
          const errPayload = (await response.json().catch(() => ({}))) as {
            error?: string;
            fallbackEligible?: boolean;
          };

          if (response.status === 400 && errPayload.fallbackEligible === false) {
            setBanner({
              kind: 'error',
              title: 'Invalid disruption input',
              detail: errPayload.error || 'Please describe the disruption clearly.',
            });
            setIsAnalysing(false);
            return;
          }

          const reason = errPayload.error || 'Gemini API endpoint returned an error.';
          analysisResult = runLocalFallbackParser(query, timetable, reason);
        }
      } catch {
        analysisResult = runLocalFallbackParser(
          query,
          timetable,
          'Unable to reach /api/analyze-disruption; switched to local fallback parser.'
        );
      }
    }

    setLastAnalysis(analysisResult);

    if (analysisResult.status === 'clarification_needed' || !analysisResult.parsed) {
      setBanner({
        kind: 'warning',
        title: 'Clarification required before modifying timetable',
        detail:
          analysisResult.clarificationQuestion ||
          'Please specify which faculty member, classroom, or lab is unavailable.',
      });
      setIsAnalysing(false);
      return;
    }

    // Apply deterministic resolution engine against the CURRENT updated timetable
    const result = resolveDisruption(
      timetable,
      constraints,
      analysisResult.parsed,
      query,
      analysisResult.source,
      analysisResult.fallbackReason
    );

    setTimetable(result.timetable);
    setConstraints(result.constraints);
    setHistory((prev) => [result.historyItem, ...prev]);

    const sourceLabel =
      analysisResult.source === 'gemini'
        ? 'Gemini API'
        : 'Local Fallback Parser (Gemini unavailable)';

    if (result.unresolvedCount > 0) {
      const unresolvedNames = result.historyItem.changes
        .filter((c) => c.status === 'unresolved')
        .map((c) => `${c.className} ${c.subject}`)
        .join(', ');

      setBanner({
        kind: 'error',
        title: `No feasible solution found for ${unresolvedNames}`,
        detail: `No changes were applied to unresolved classes. (${sourceLabel})`,
      });
    } else if (result.resolvedCount === 0) {
      setBanner({
        kind: 'warning',
        title: 'Constraint recorded · No currently scheduled classes impacted',
        detail: `${formatRoomDisplay(result.historyItem.parsed.resource)} is marked unavailable from ${result.historyItem.parsed.unavailableFrom}:00 to ${result.historyItem.parsed.unavailableUntil}:00. (${sourceLabel})`,
      });
    } else {
      const resolvedNames = result.historyItem.changes
        .filter((c) => c.status === 'resolved')
        .map((c) => `${c.className} ${c.subject}`)
        .join(', ');

      setBanner({
        kind: 'success',
        title: `Timetable rescued with zero clashes — updated ${resolvedNames}`,
        detail: `Verified faculty, class, and room constraints independently in TypeScript. Parsed via ${sourceLabel}.`,
      });
    }

    setIsAnalysing(false);
  };

  const handleRunDemoPrompt = (prompt: string) => {
    setActiveSection('disruption');
    setMessageInput(prompt);
    void handleAnalyse(prompt);
  };

  const totalConflicts = validation.totalClashes + unresolvedCount;
  const pageHeader = SECTION_TITLES[activeSection];
  const pendingLeavesCount = useMemo(
    () => leaveRequests.filter((r) => r.status === 'pending').length,
    [leaveRequests]
  );
  const crucialLeavesCount = useMemo(
    () =>
      leaveRequests
        .filter((r) => r.status === 'pending')
        .filter((r) => analyzeLeaveImpact(timetable, constraints, r).isCrucialDay).length,
    [leaveRequests, timetable, constraints]
  );
  const isAdmin = adminUser?.role === 'admin';

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] text-slate-600">
        <div className="flex items-center gap-2.5 text-sm font-medium">
          <Loader2 className="h-4 w-4 animate-spin text-[#2563EB]" />
          Loading ClassRescue…
        </div>
      </div>
    );
  }

  if (!adminUser) {
    return (
      <LoginPage
        mode={authMode}
        backendAvailable={backendAvailable}
        onBackendUnavailable={() => setBackendAvailable(false)}
        onAuthenticated={handleAuthenticated}
        initialError={authError}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-4 py-3.5">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setActiveSection('menu')}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#2563EB] text-white transition-colors hover:bg-[#1D4ED8]"
                aria-label="Go to Main Menu"
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect x="3" y="4" width="18" height="16" rx="2" />
                  <path d="M3 10h18" />
                  <path d="m9 15 2 2 4-4" />
                </svg>
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                    {COLLEGE_INFO.appName}
                  </span>
                  <span className="hidden text-slate-300 md:inline">·</span>
                  <span className="hidden truncate text-xs font-medium text-slate-500 md:inline">
                    {pageHeader.title}
                  </span>
                </div>
                <p className="truncate text-xs text-slate-500">
                  {COLLEGE_INFO.department} · {COLLEGE_INFO.college} · {COLLEGE_INFO.date}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-3">
              <span
                className={`hidden items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap lg:inline-flex ${
                  totalConflicts === 0
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-red-50 text-red-700'
                }`}
              >
                {totalConflicts === 0 ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Operational
                  </>
                ) : (
                  <>
                    <AlertCircle className="h-3.5 w-3.5" />
                    {totalConflicts} conflict(s)
                  </>
                )}
              </span>

              <ProfileMenu
                admin={adminUser}
                pendingLeavesCount={pendingLeavesCount}
                onNavigate={setActiveSection}
                onOpenSwitchAdmin={() => setSwitchModalOpen(true)}
                onSignOut={handleSignOut}
              />
            </div>
          </div>

          {isAdmin && (
            <TopNav
              activeSection={activeSection}
              onSelectSection={setActiveSection}
              activeDisruptionsCount={constraints.length}
              pendingLeavesCount={pendingLeavesCount}
              historyCount={history.length}
            />
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
          {!isAdmin ? (
            <FacultyPortal
              user={adminUser}
              timetable={timetable}
              constraints={constraints}
              myRequests={leaveRequests}
              onSubmitLeave={handleSubmitLeaveRequest}
            />
          ) : (
            <>
          {banner && (
            <div
              role="status"
              className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3.5 text-sm ${
                banner.kind === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : banner.kind === 'warning'
                    ? 'border-amber-200 bg-amber-50 text-amber-900'
                    : 'border-red-200 bg-red-50 text-red-900'
              }`}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                {banner.kind === 'success' ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                ) : (
                  <AlertCircle
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      banner.kind === 'warning' ? 'text-amber-600' : 'text-red-600'
                    }`}
                  />
                )}
                <div className="min-w-0">
                  <div className="font-semibold">{banner.title}</div>
                  <div className="mt-0.5 text-xs opacity-90">{banner.detail}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setBanner(null)}
                aria-label="Dismiss notification"
                className="rounded-md p-1 opacity-70 hover:opacity-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {activeSection === 'menu' && (
            <MainMenu
              admin={adminUser}
              timetable={timetable}
              constraints={constraints}
              totalConflicts={totalConflicts}
              pendingLeavesCount={pendingLeavesCount}
              crucialLeavesCount={crucialLeavesCount}
              historyCount={history.length}
              onNavigate={setActiveSection}
            />
          )}

          {activeSection === 'dashboard' && (
            <>
              <section
                aria-label="Summary statistics"
                className="grid grid-cols-2 gap-4 lg:grid-cols-4"
              >
                <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
                  <div className="text-xs font-medium text-slate-500">Total Classes</div>
                  <div className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
                    {timetable.length}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">SY-A &amp; SY-B today</div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
                  <div className="text-xs font-medium text-slate-500">
                    Active Disruptions
                  </div>
                  <div
                    className={`mt-2 font-mono text-3xl font-semibold tabular-nums ${
                      constraints.length > 0 ? 'text-red-600' : 'text-slate-900'
                    }`}
                  >
                    {constraints.length}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    {constraints.length === 0
                      ? 'No unavailable resources'
                      : 'Cumulative constraints'}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
                  <div className="text-xs font-medium text-slate-500">Resolved Classes</div>
                  <div
                    className={`mt-2 font-mono text-3xl font-semibold tabular-nums ${
                      modifiedCount > 0 ? 'text-emerald-600' : 'text-slate-900'
                    }`}
                  >
                    {modifiedCount}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    {modifiedCount === 0 ? 'All on original plan' : 'Updated & verified'}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
                  <div className="text-xs font-medium text-slate-500">
                    Timetable Conflicts
                  </div>
                  <div
                    className={`mt-2 font-mono text-3xl font-semibold tabular-nums ${
                      totalConflicts > 0 ? 'text-red-600' : 'text-emerald-600'
                    }`}
                  >
                    {totalConflicts}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    {totalConflicts === 0 ? 'All 3 checks passed' : 'Attention required'}
                  </div>
                </div>
              </section>

              <DisruptionPanel
                message={messageInput}
                onMessageChange={setMessageInput}
                onAnalyse={handleAnalyse}
                onReset={handleResetDemo}
                isLoading={isAnalysing}
                lastAnalysis={lastAnalysis}
                activeConstraints={constraints}
                showJsonInspector={false}
              />

              <div className="grid gap-6 xl:grid-cols-3">
                <section className="rounded-xl border border-slate-200 bg-white xl:col-span-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
                    <div>
                      <h2 className="text-sm font-semibold text-slate-900">
                        Today&apos;s Timetable
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-500">
                        10:00 AM–1:00 PM · Highlighted green rows show resolved changes
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveSection('timetable')}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8] whitespace-nowrap"
                    >
                      View availability matrix
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <TimetableTable entries={timetable} />
                </section>

                <div className="space-y-6">
                  <ConflictCheckPanel validation={validation} />
                  {latestHistoryItem ? (
                    <NoticeCard
                      noticeText={latestHistoryItem.noticeText}
                      resolvedAt={latestHistoryItem.resolvedAt}
                    />
                  ) : (
                    <section className="rounded-xl border border-slate-200 bg-white p-5">
                      <h2 className="text-sm font-semibold text-slate-900">
                        Student Notice Generator
                      </h2>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                        Run a disruption scenario above to automatically generate a copy-ready notice for students with the updated faculty, room, and timing.
                      </p>
                    </section>
                  )}
                </div>
              </div>

              {latestHistoryItem && latestHistoryItem.changes.length > 0 && (
                <section className="rounded-xl border border-slate-200 bg-white">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
                    <div>
                      <h2 className="text-sm font-semibold text-slate-900">
                        Latest Resolution Summary
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-500">
                        “{latestHistoryItem.disruptionMessage}” ·{' '}
                        {latestHistoryItem.source === 'gemini'
                          ? 'Gemini API'
                          : 'Local Fallback Parser (Gemini unavailable)'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveSection('history')}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8] whitespace-nowrap"
                    >
                      Full history ({history.length})
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="divide-y divide-slate-100 px-5">
                    {latestHistoryItem.changes.map((change) => {
                      const ok = change.status === 'resolved' && change.updated;
                      return (
                        <div key={change.entryId} className="space-y-2 py-4">
                          <div className="grid gap-3 text-xs md:grid-cols-2">
                            <div className="rounded-lg bg-slate-50 px-3.5 py-2.5">
                              <span className="font-semibold text-slate-500">Original: </span>
                              <span className="font-mono text-slate-800 tabular-nums">
                                {change.className} | {change.subject} |{' '}
                                {change.previous.faculty} |{' '}
                                {formatRoomDisplay(change.previous.room)} |{' '}
                                {change.previous.timeLabel}
                              </span>
                            </div>
                            <div
                              className={`rounded-lg px-3.5 py-2.5 ${
                                ok ? 'bg-emerald-50' : 'bg-red-50'
                              }`}
                            >
                              <span
                                className={`font-semibold ${
                                  ok ? 'text-emerald-700' : 'text-red-700'
                                }`}
                              >
                                {ok ? 'Updated: ' : 'Unresolved: '}
                              </span>
                              <span
                                className={`font-mono tabular-nums ${
                                  ok ? 'font-medium text-emerald-900' : 'text-red-800'
                                }`}
                              >
                                {ok && change.updated
                                  ? `${change.className} | ${change.subject} | ${change.updated.faculty} | ${formatRoomDisplay(change.updated.room)} | ${change.updated.timeLabel}`
                                  : 'No feasible solution found.'}
                              </span>
                            </div>
                          </div>
                          <p className="text-xs leading-relaxed text-slate-600">
                            <span className="font-semibold text-slate-800">Reason:</span>{' '}
                            {change.reason}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}
            </>
          )}

          {activeSection === 'timetable' && (
            <>
              <section className="rounded-xl border border-slate-200 bg-white">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900">
                      Current Schedule ({timetable.length} Classes)
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Updates dynamically after each resolved disruption
                    </p>
                  </div>
                  <span
                    className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                      totalConflicts === 0
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-red-50 text-red-700'
                    }`}
                  >
                    {totalConflicts === 0 ? 'Zero conflicts verified' : `${totalConflicts} conflict(s)`}
                  </span>
                </div>
                <TimetableTable entries={timetable} />
              </section>

              <ResourceMatrix timetable={timetable} constraints={constraints} />
            </>
          )}

          {activeSection === 'disruption' && (
            <>
              <DisruptionPanel
                message={messageInput}
                onMessageChange={setMessageInput}
                onAnalyse={handleAnalyse}
                onReset={handleResetDemo}
                isLoading={isAnalysing}
                lastAnalysis={lastAnalysis}
                activeConstraints={constraints}
                showJsonInspector={true}
              />

              <div className="grid gap-6 xl:grid-cols-3">
                <div className="xl:col-span-2">
                  {latestHistoryItem ? (
                    <NoticeCard
                      noticeText={latestHistoryItem.noticeText}
                      resolvedAt={latestHistoryItem.resolvedAt}
                    />
                  ) : (
                    <section className="rounded-xl border border-slate-200 bg-white p-6">
                      <h2 className="text-sm font-semibold text-slate-900">
                        How ClassRescue handles cascading disruptions
                      </h2>
                      <ol className="mt-3 space-y-2 text-sm text-slate-600 list-decimal list-inside">
                        <li>
                          Run <strong className="font-medium text-slate-800">Simulate Patil Sir Leave</strong> to reassign SY-B DSA to Deshmukh at 11–12 in Room 302.
                        </li>
                        <li>
                          Then run <strong className="font-medium text-slate-800">Simulate Lab 2 Failure</strong> to move SY-A DBMS Lab to 12–1 in Lab 1 with Kulkarni while preserving Deshmukh.
                        </li>
                        <li>
                          Try an ambiguous message like “Someone is absent” to see clarification prompts without guessing.
                        </li>
                      </ol>
                    </section>
                  )}
                </div>
                <ConflictCheckPanel validation={validation} />
              </div>

              <section className="rounded-xl border border-slate-200 bg-white">
                <div className="border-b border-slate-100 px-5 py-4">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Current Updated Timetable
                  </h2>
                </div>
                <TimetableTable entries={timetable} compact />
              </section>
            </>
          )}

          {activeSection === 'leaves' && (
            <LeaveRequestsView
              requests={leaveRequests}
              timetable={timetable}
              constraints={constraints}
              onDecide={handleDecideLeave}
            />
          )}

          {activeSection === 'history' && (
            <HistoryView
              history={history}
              onRunDemoPrompt={handleRunDemoPrompt}
            />
          )}

          {activeSection === 'settings' && (
            <SettingsView
              geminiConfigured={geminiConfigured}
              onReset={handleResetDemo}
            />
          )}
            </>
          )}
      </main>

      {switchModalOpen && (
        <SwitchAdminModal
          currentAdmin={adminUser}
          authToken={authToken}
          backendAvailable={backendAvailable}
          onClose={() => setSwitchModalOpen(false)}
          onSwitched={handleSwitchedAdmin}
          onAccountCreated={handleAccountCreated}
        />
      )}
    </div>
  );
}
