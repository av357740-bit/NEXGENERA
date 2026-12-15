import React, { useEffect, useState } from 'react';
import { ArrowRight, Crown, ShieldCheck, Users } from 'lucide-react';
import type { TeamMemberLiveView } from '../../shared/types';
import { isHindiLike, useApp } from '../context/AppContext';
import { fetchPublicJson } from '../lib/api';

interface TeamPresenceResponse {
  members: TeamMemberLiveView[];
  onlineCount: number;
  totalCount: number;
  onlineWindowMinutes: number;
  checkedAt: string;
}

export const TeamSectionStrip: React.FC = () => {
  const { navigate, lang } = useApp();
  const isHi = isHindiLike(lang);
  const [data, setData] = useState<TeamPresenceResponse | null>(null);

  useEffect(() => {
    let active = true;
    const load = () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      fetchPublicJson<TeamPresenceResponse>('/api/public/team')
        .then((res) => {
          if (active && res?.members) setData(res);
        })
        .catch(() => undefined);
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
  }, []);

  if (!data || data.members.length === 0) return null;

  return (
    <section
      aria-label={isHi ? 'नेक्स्टजेनएरा टीम' : 'NextGenEra Team'}
      data-testid="dashboard-team-strip"
      className="mt-10 border-t border-slate-200 pt-8 dark:border-slate-800"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#007DA8] dark:text-[#01E8FC]">
            <Users className="h-3.5 w-3.5" />
            <span>
              {isHi
                ? `नेक्स्टजेनएरा डिजिटल एजुकेशन टीम · ${data.totalCount} सदस्य`
                : `NextGenEra Editorial & Career Team · ${data.totalCount} Members`}
            </span>
          </p>
          <h2 className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-white md:text-2xl">
            {lang === 'mix'
              ? 'हमारी टीम से मिलें (Meet Our Team)'
              : lang === 'hi'
                ? 'हमारी समर्पित टीम'
                : 'Meet Our Team'}
          </h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 sm:text-sm">
            {isHi
              ? 'हर सेक्शन (Govt Jobs, Private, Current Affairs, Subjects, Mock Tests) को समर्पित डेस्क मैनेजर्स संभालते हैं।'
              : 'Dedicated desk managers verify and curate Jobs, Current Affairs, Core Subjects, and Mock Tests.'}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
            <span
              className={`h-2 w-2 rounded-full ${
                data.onlineCount > 0 ? 'bg-emerald-500' : 'bg-slate-400 dark:bg-slate-600'
              }`}
            />
            <span className="font-mono-tabular">
              {data.onlineCount} {isHi ? 'ऑनलाइन' : 'Online'}
            </span>
          </span>

          <a
            href="/team"
            onClick={(e) => {
              e.preventDefault();
              navigate('/team');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#007DA8] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#006285] whitespace-nowrap"
          >
            <span>{isHi ? 'पूरी टीम देखें' : 'Meet Full Team'}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>

      {/* Compact Horizontal Strip on Mobile + Crisp Grid on Desktop */}
      <div className="-mx-4 mt-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 no-scrollbar md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0 lg:grid-cols-4">
        {data.members.map((member) => {
          const bio =
            lang === 'mix'
              ? member.shortBioMix
              : lang === 'hi'
                ? member.shortBioHi
                : member.shortBioEn;
          const role =
            lang === 'mix'
              ? member.roleMix
              : lang === 'hi'
                ? member.roleHi
                : member.roleEn;

          return (
            <div
              key={member.id}
              className="flex w-[76vw] max-w-[270px] shrink-0 snap-start flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-2xs transition-colors hover:border-[#007DA8]/60 md:w-auto md:max-w-none dark:border-slate-800 dark:bg-slate-900 dark:hover:border-[#01E8FC]/50"
            >
              <div>
                <div className="flex items-start gap-3">
                  <div className="relative shrink-0">
                    <img
                      src={member.avatarPath}
                      alt={member.name}
                      width={48}
                      height={48}
                      loading="lazy"
                      decoding="async"
                      className="h-12 w-12 rounded-full border-2 object-cover object-top"
                      style={{
                        borderColor: member.accentColor,
                        objectPosition: member.avatarObjectPosition || '50% 15%',
                      }}
                    />
                    {member.tier === 'owner' && (
                      <span
                        title="Founder & Platform Owner"
                        className="absolute -bottom-0.5 -right-0.5 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-amber-500 text-slate-950 ring-2 ring-white dark:ring-slate-900"
                      >
                        <Crown className="h-2.5 w-2.5" />
                      </span>
                    )}
                    {member.tier === 'coordinator' && (
                      <span
                        title="Operations Coordinator"
                        className="absolute -bottom-0.5 -right-0.5 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-violet-600 text-white ring-2 ring-white dark:ring-slate-900"
                      >
                        <ShieldCheck className="h-2.5 w-2.5" />
                      </span>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <h3 className="truncate font-display text-sm font-bold text-slate-900 dark:text-white">
                        {member.name}
                      </h3>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                          member.isOnline
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {member.isOnline && <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />}
                        <span>{member.isOnline ? 'Online' : 'Offline'}</span>
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] font-semibold text-[#007DA8] dark:text-[#01E8FC]">
                      {role}
                    </p>
                  </div>
                </div>

                <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {bio}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
