import React, { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Clock, Crown, ShieldCheck, Users } from 'lucide-react';
import type { TeamMemberLiveView } from '../../shared/types';
import { isHindiLike, useApp } from '../context/AppContext';
import { fetchPublicJson } from '../lib/api';
import { applyRouteSeo } from '../utils/seo';

interface TeamPresenceResponse {
  members: TeamMemberLiveView[];
  onlineCount: number;
  totalCount: number;
  onlineWindowMinutes: number;
  checkedAt: string;
}

function formatLastActiveIst(iso: string | null, isHi: boolean): string {
  if (!iso) return isHi ? 'सक्रिय प्रतीक्षा में' : 'Standby';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return isHi ? 'सक्रिय प्रतीक्षा में' : 'Standby';
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(dt) + ' IST';
  } catch {
    return dt.toLocaleString();
  }
}

export const TeamPage: React.FC = () => {
  const { navigate, lang, liveDataVersion } = useApp();
  const isHi = isHindiLike(lang);
  const [data, setData] = useState<TeamPresenceResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    applyRouteSeo({
      title: 'Meet Our Team — 11-Member Editorial & AI Desk Team',
      description:
        'Meet the 11-member NextGenEra AI Cyber desk management team verifying Government Jobs, Private Opportunities, Daily Current Affairs, NCERT Exam Prep & Free AI Hub.',
      canonicalPath: '/team',
      keywords: 'NextGenEra AI Cyber Team, Editorial Desk, Verified Sarkari Job Portal Team, India Exam Prep',
    });
  }, []);

  useEffect(() => {
    let active = true;
    const load = () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      fetchPublicJson<TeamPresenceResponse>('/api/public/team')
        .then((res) => {
          if (active && res?.members) setData(res);
        })
        .catch(() => undefined)
        .finally(() => {
          if (active) setLoading(false);
        });
    };

    load();
    const timer = window.setInterval(load, 60_000);
    const onVisible = () => {
      if (!document.hidden) load();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [liveDataVersion]);

  const leadership = (data?.members || []).filter(
    (m) => m.tier === 'owner' || m.tier === 'coordinator'
  );
  const managers = (data?.members || []).filter((m) => m.tier === 'manager');

  return (
    <div className="mx-auto max-w-7xl px-3 py-6 sm:px-6 md:py-9" data-testid="team-page">
      {/* Breadcrumb */}
      <button
        type="button"
        onClick={() => navigate('/')}
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#007DA8] hover:underline dark:text-[#01E8FC] cursor-pointer"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>{isHi ? 'डैशबोर्ड पर वापस जाएँ' : 'Back to Dashboard'}</span>
      </button>

      {/* Editorial Hero Header */}
      <header className="overflow-hidden rounded-2xl border border-slate-200 bg-[#00122E] text-white shadow-sm dark:border-slate-800">
        <div className="h-1.5 w-full bg-gradient-to-r from-[#007DA8] via-[#01E8FC] to-amber-400" />
        <div className="flex flex-col justify-between gap-6 p-6 sm:p-8 lg:flex-row lg:items-center">
          <div className="max-w-3xl">
            <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#01E8FC]">
              <Users className="h-4 w-4" />
              <span>NextGenEra AI Cyber · Digital Education &amp; Career Management Team</span>
            </p>
            <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl md:text-4xl">
              {lang === 'mix'
                ? 'हमारी टीम से मिलें — 11 सदस्य, 1 लक्ष्य'
                : lang === 'hi'
                  ? 'हमारी टीम से मिलें — 11 समर्पित सदस्य'
                  : 'Meet Our Team — 11 Members, 1 Unified Mission'}
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
              {isHi
                ? 'हर सरकारी नौकरी, प्राइवेट अवसर, करंट अफेयर्स, कोर सब्जेक्ट्स, PYQ मॉक टेस्ट और PDF संसाधन को हमारी 11-सदस्यीय विशेषज्ञ डेस्क टीम सत्यापित करके सरल भाषा में आप तक पहुँचाती है।'
                : 'Our 11-member editorial and desk management team verifies every Government Notification, Private Opportunity, Daily Current Affair, Core Subject Capsule, and PYQ Mock Test before publishing.'}
            </p>
          </div>

          <div className="flex flex-wrap gap-3 shrink-0">
            <div className="rounded-xl border border-white/15 bg-white/5 px-4 py-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                {isHi ? 'कुल टीम सदस्य' : 'Total Members'}
              </p>
              <p className="font-mono-tabular mt-0.5 text-2xl font-extrabold text-white">
                {data?.totalCount ?? 11}
              </p>
            </div>
            <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-300">
                {isHi ? 'अभी ऑनलाइन (30m)' : 'Live Online (30m)'}
              </p>
              <p className="font-mono-tabular mt-0.5 flex items-center gap-2 text-2xl font-extrabold text-emerald-300">
                <span
                  className={`h-2.5 w-2.5 rounded-full ${
                    (data?.onlineCount || 0) > 0 ? 'bg-emerald-400' : 'bg-slate-500'
                  }`}
                />
                <span>{data?.onlineCount ?? 0}</span>
              </p>
            </div>
          </div>
        </div>
      </header>

      {loading ? (
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-900"
            />
          ))}
        </div>
      ) : (
        <>
          {/* TIER 1: LEADERSHIP ROW (Founder & Platform Owner + Operations Coordinator) */}
          <section className="mt-8">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white sm:text-xl">
              {isHi ? 'नेतृत्व और संचालन (Leadership & Coordination)' : 'Leadership & Coordination'}
            </h2>
            <div className="mt-4 grid gap-5 md:grid-cols-2">
              {leadership.map((member) => {
                const role =
                  lang === 'mix' ? member.roleMix : lang === 'hi' ? member.roleHi : member.roleEn;
                const bio =
                  lang === 'mix' ? member.fullBioMix : lang === 'hi' ? member.fullBioHi : member.fullBioEn;
                const dept = isHi ? member.departmentHi : member.departmentEn;

                return (
                  <article
                    key={member.id}
                    className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-colors hover:border-[#007DA8]/60 dark:border-slate-800 dark:bg-slate-900 sm:p-6"
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                      <div className="relative w-fit shrink-0">
                        <img
                          src={member.avatarPath}
                          alt={member.name}
                          width={92}
                          height={92}
                          className="h-[92px] w-[92px] rounded-2xl border-2 object-cover object-top shadow-sm"
                          style={{
                            borderColor: member.accentColor,
                            objectPosition: member.avatarObjectPosition || '50% 15%',
                          }}
                        />
                        <span
                          className="absolute -bottom-1.5 -right-1.5 flex h-7 w-7 items-center justify-center rounded-full text-white shadow-xs ring-2 ring-white dark:ring-slate-900"
                          style={{ backgroundColor: member.accentColor }}
                        >
                          {member.tier === 'owner' ? (
                            <Crown className="h-3.5 w-3.5" />
                          ) : (
                            <ShieldCheck className="h-3.5 w-3.5" />
                          )}
                        </span>
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="font-display text-xl font-extrabold text-slate-900 dark:text-white">
                                {member.name}
                              </h3>
                              <span
                                className="rounded px-2 py-0.5 font-mono-tabular text-[11px] font-extrabold text-white"
                                style={{ backgroundColor: member.accentColor }}
                              >
                                {member.code}
                              </span>
                            </div>
                            <p className="mt-0.5 text-xs font-bold text-[#007DA8] dark:text-[#01E8FC]">
                              {role}
                            </p>
                          </div>

                          <span
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold ${
                              member.isOnline
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : 'border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400'
                            }`}
                          >
                            {member.isOnline && <span className="h-2 w-2 rounded-full bg-emerald-500" />}
                            <span>{member.isOnline ? 'Online' : 'Offline'}</span>
                          </span>
                        </div>

                        <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span>{dept}</span>
                        </p>

                        <p className="mt-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                          {bio}
                        </p>

                        {member.lastActiveAt && (
                          <p className="mt-3 inline-flex items-center gap-1.5 font-mono-tabular text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            <Clock className="h-3 w-3" />
                            <span>
                              {isHi ? 'अंतिम सक्रिय:' : 'Last Active:'}{' '}
                              {formatLastActiveIst(member.lastActiveAt, isHi)}
                            </span>
                          </p>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          {/* TIER 2: 9 DEPARTMENT MANAGERS */}
          <section className="mt-10">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white sm:text-xl">
                {isHi
                  ? 'विभागीय विशेषज्ञ और डेस्क मैनेजर्स (9 Department Managers)'
                  : 'Department Specialists & Desk Managers'}
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {isHi
                  ? '30 मिनट की लाइव गतिविधि के आधार पर Online / Offline स्थिति'
                  : 'Live Online / Offline presence reflects activity within the last 30 minutes'}
              </span>
            </div>

            <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {managers.map((member) => {
                const role =
                  lang === 'mix' ? member.roleMix : lang === 'hi' ? member.roleHi : member.roleEn;
                const bio =
                  lang === 'mix' ? member.fullBioMix : lang === 'hi' ? member.fullBioHi : member.fullBioEn;
                const dept = isHi ? member.departmentHi : member.departmentEn;

                return (
                  <article
                    key={member.id}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-colors hover:border-[#007DA8]/60 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-[#01E8FC]/50"
                  >
                    <div>
                      <div className="flex items-start gap-3.5">
                        <img
                          src={member.avatarPath}
                          alt={member.name}
                          width={68}
                          height={68}
                          loading="lazy"
                          decoding="async"
                          className="h-[68px] w-[68px] shrink-0 rounded-2xl border-2 object-cover object-top shadow-2xs"
                          style={{ borderColor: member.accentColor }}
                        />

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1.5">
                            <h3 className="truncate font-display text-base font-extrabold text-slate-900 dark:text-white">
                              {member.name}
                            </h3>
                            <span
                              className={`inline-flex shrink-0 items-center gap-1 rounded px-2 py-0.5 text-[10.5px] font-bold ${
                                member.isOnline
                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                  : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                              }`}
                            >
                              {member.isOnline && <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />}
                              <span>{member.isOnline ? 'Online' : 'Offline'}</span>
                            </span>
                          </div>

                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            <span
                              className="rounded px-1.5 py-0.5 font-mono-tabular text-[10px] font-extrabold text-white"
                              style={{ backgroundColor: member.accentColor }}
                            >
                              {member.code}
                            </span>
                            <span className="truncate text-xs font-semibold text-[#007DA8] dark:text-[#01E8FC]">
                              {role}
                            </span>
                          </div>

                          <p className="mt-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            {dept}
                          </p>
                        </div>
                      </div>

                      <p className="mt-3.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300 sm:text-[13px]">
                        {bio}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1 font-mono-tabular">
                        <Clock className="h-3 w-3" />
                        {member.lastActiveAt
                          ? formatLastActiveIst(member.lastActiveAt, isHi)
                          : isHi
                            ? 'डेस्क सक्रिय प्रतीक्षा'
                            : 'Desk Standby'}
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        </>
      )}
    </div>
  );
};
