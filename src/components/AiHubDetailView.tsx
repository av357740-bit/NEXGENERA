import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  Cpu,
  ExternalLink,
  Globe,
  Home,
  Lightbulb,
  Share2,
  Sparkles,
  Wrench,
} from 'lucide-react';
import type { AiHubModel, AiHubSubject, AiHubTopic } from '../../shared/types';
import { MicroDateCaption } from './MicroDateCaption';
import { isHindiLike, useApp } from '../context/AppContext';
import { applyRouteSeo } from '../utils/seo';

export interface FreeAiRecipe {
  id: string;
  badgeEn: string;
  badgeHi: string;
  timeEn: string;
  timeHi: string;
  titleEn: string;
  titleHi: string;
  summaryEn: string;
  summaryHi: string;
  freeTools: string[];
  stepsEn: string[];
  stepsHi: string[];
  starterPrompt: string;
}

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

const AiHubBreadcrumbs: React.FC<{ items: BreadcrumbItem[]; onNavigate: (href: string) => void }> = ({
  items,
  onNavigate,
}) => (
  <nav
    aria-label="Breadcrumb"
    data-testid="ai-hub-breadcrumbs"
    className="mb-3.5 flex flex-wrap items-center gap-1 text-[11px] font-medium text-slate-500 sm:mb-4 sm:text-xs dark:text-slate-400"
  >
    {items.map((item, idx) => {
      const isLast = idx === items.length - 1;
      return (
        <React.Fragment key={`${item.label}-${idx}`}>
          {idx > 0 && <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />}
          {item.href && !isLast ? (
            <a
              href={item.href}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(item.href!);
              }}
              className="inline-flex items-center gap-1 rounded px-1 py-0.5 text-slate-600 transition-colors hover:text-[#007DA8] dark:text-slate-300 dark:hover:text-[#01E8FC]"
            >
              {idx === 0 && <Home className="h-3 w-3 shrink-0" />}
              <span className="truncate max-w-[180px] sm:max-w-[260px]">{item.label}</span>
            </a>
          ) : (
            <span
              aria-current="page"
              className="truncate max-w-[240px] font-bold text-slate-900 sm:max-w-md dark:text-white"
            >
              {item.label}
            </span>
          )}
        </React.Fragment>
      );
    })}
  </nav>
);

interface ModelDetailProps {
  model: AiHubModel;
  allModels: AiHubModel[];
}

export const AiModelFullGuidePage: React.FC<ModelDetailProps> = ({ model, allModels }) => {
  const { lang, navigate, isBookmarked, toggleBookmark, shareItem, showToast } = useApp();
  const isHi = isHindiLike(lang);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    applyRouteSeo({
      title: `${model.name} Free Guide (${model.maker}) — कैसे चलाएँ व फ्री प्लान`,
      description: isHi ? `${model.name}: ${model.taglineHi} ${model.freeTierHi}` : `${model.name}: ${model.taglineEn} ${model.freeTierEn}`,
      canonicalPath: `/ai-hub/model/${model.slug}`,
    });
  }, [model, isHi]);

  const idx = allModels.findIndex((m) => m.slug === model.slug);
  const prevModel = idx > 0 ? allModels[idx - 1] : null;
  const nextModel = idx >= 0 && idx < allModels.length - 1 ? allModels[idx + 1] : null;

  const relatedModels = useMemo(() => {
    const sameCat = allModels.filter((m) => m.slug !== model.slug && (m.category === model.category || m.region === model.region));
    return sameCat.slice(0, 4);
  }, [allModels, model]);

  const starterPrompts = useMemo(
    () => [
      {
        id: 'student',
        titleHi: 'छात्र / सरकारी परीक्षा प्रैक्टिस प्रॉम्प्ट',
        titleEn: 'Student & Exam Prep Starter Prompt',
        text: isHi
          ? `तुम एक अनुभवी भारतीय शिक्षक की तरह काम करो। मुझे ${model.name} का उपयोग करके आज के मुख्य विषय को आसान हिंदी-इंग्लिश भाषा में समझाओ, 5 महत्वपूर्ण वन-लाइनर नोट्स दो और 3 परीक्षा-स्तरीय MCQs व्याख्या सहित बनाओ।`
          : `Act as an expert Indian exam mentor using ${model.name}. Explain today's key topic in crisp structured notes, give 5 high-yield revision one-liners, and create 3 exam-level MCQs with clear explanations.`,
      },
      {
        id: 'productivity',
        titleHi: 'रोज़मर्रा के काम / करियर व स्किल प्रॉम्प्ट',
        titleEn: 'Daily Productivity & Career Prompt',
        text: isHi
          ? `${model.name} की मदद से मेरे इस कार्य को आसान स्टेप-बाय-स्टेप प्लान में बदलो। हर स्टेप 100% फ्री टूल्स के साथ बताओ और अंत में एक चेकलिस्ट दो: [यहाँ अपना काम लिखें]`
          : `Break down my goal into a practical step-by-step action plan using 100% free tools and finish with a quick verification checklist: [Describe your task here]`,
      },
    ],
    [model.name, isHi]
  );

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 2000);
      showToast(isHi ? 'प्रॉम्प्ट कॉपी हो गया!' : 'Prompt copied!', 'success');
    } catch {
      showToast(isHi ? 'कॉपी करने में समस्या आई' : 'Unable to copy', 'error');
    }
  };

  const saved = isBookmarked('ai_model', model.id);

  return (
    <div className="mx-auto max-w-6xl px-3 py-4 sm:px-6 sm:py-6" data-testid="ai-model-full-guide-page">
      <AiHubBreadcrumbs
        onNavigate={navigate}
        items={[
          { label: isHi ? 'होम' : 'Home', href: '/' },
          { label: isHi ? 'Free AI Hub' : 'Free AI Hub', href: '/ai-hub' },
          { label: isHi ? 'AI मॉडल्स' : 'AI Models', href: '/ai-hub?tab=models' },
          { label: model.name },
        ]}
      />

      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
        {/* Main Guide Column */}
        <article className="min-w-0 space-y-4 sm:space-y-5 lg:col-span-8">
          <header className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0F172A]">
            <div className="h-1.5 w-full bg-[#007DA8] dark:bg-[#01E8FC]" />
            <div className="p-4 sm:p-6">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={`inline-flex items-center rounded-md px-2 py-0.5 text-[10.5px] font-bold ${
                    model.region === 'india'
                      ? 'bg-orange-50 text-orange-700 ring-1 ring-orange-200 dark:bg-orange-950/50 dark:text-orange-300 dark:ring-orange-800/60'
                      : 'bg-cyan-50 text-[#007DA8] ring-1 ring-cyan-200 dark:bg-cyan-950/50 dark:text-[#01E8FC] dark:ring-cyan-800/60'
                  }`}
                >
                  {model.region === 'india' ? '🇮🇳 Made in India' : `🌍 ${model.country}`}
                </span>
                {model.supportsMcpOrConnectors && (
                  <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[10.5px] font-bold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                    MCP / Connectors Ready
                  </span>
                )}
                {model.supportsSkillsOrAgents && (
                  <span className="rounded-md bg-violet-50 px-2 py-0.5 text-[10.5px] font-bold text-violet-700 dark:bg-violet-950/50 dark:text-violet-300">
                    AI Agents / Workflows
                  </span>
                )}
                {model.supportsHindiIndianLang && (
                  <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[10.5px] font-bold text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300">
                    हिंदी व भारतीय भाषाएँ
                  </span>
                )}
              </div>

              <h1 className="mt-2.5 font-display text-xl font-extrabold leading-tight text-slate-900 sm:text-3xl dark:text-white">
                {model.name} — {isHi ? 'फ्री में कैसे चलाएँ (संपूर्ण गाइड)' : 'Complete Free User Guide'}
              </h1>
              <p className="mt-1 text-xs font-semibold text-slate-500 sm:text-sm dark:text-slate-400">
                {isHi ? 'निर्माता:' : 'Built by'} {model.maker} · {model.country}
              </p>

              <p className="mt-3 text-xs leading-relaxed text-slate-700 sm:text-[15px] dark:text-slate-300">
                {isHi ? model.taglineHi : model.taglineEn}
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3.5 dark:border-slate-800">
                <a
                  href={model.officialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#007DA8] px-4 text-xs font-bold text-white transition-colors hover:bg-[#006284] dark:bg-[#01E8FC] dark:text-slate-950"
                >
                  <span>{isHi ? 'आधिकारिक वेबसाइट फ्री खोलें' : 'Open Official Site Free'}</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
                <button
                  type="button"
                  onClick={() =>
                    toggleBookmark({
                      id: model.id,
                      type: 'ai_model',
                      slug: model.slug,
                      titleEn: model.name,
                      titleHi: `${model.name} (${model.maker})`,
                      subtitle: model.freeTierEn,
                    })
                  }
                  className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold cursor-pointer ${
                    saved
                      ? 'border-[#007DA8] bg-cyan-50 text-[#007DA8] dark:border-[#01E8FC] dark:bg-cyan-950/50 dark:text-[#01E8FC]'
                      : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  <Bookmark className="h-3.5 w-3.5" fill={saved ? 'currentColor' : 'none'} />
                  <span>{saved ? (isHi ? 'सेव्ड' : 'Saved') : isHi ? 'ऑफ़लाइन सेव करें' : 'Save Offline'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void shareItem(`${model.name} Free Guide`, `/ai-hub/model/${model.slug}`)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  <span>{isHi ? 'शेयर करें' : 'Share'}</span>
                </button>
              </div>
              <MicroDateCaption date={model.updatedAt} lang={lang} className="mt-2.5" />
            </div>
          </header>

          {/* 100% Free Tier Details */}
          <section className="rounded-2xl border border-emerald-200 bg-emerald-50/75 p-4 sm:p-5 dark:border-emerald-900/60 dark:bg-emerald-950/30">
            <h2 className="flex items-center gap-2 font-display text-sm font-extrabold text-emerald-950 sm:text-base dark:text-emerald-200">
              <Sparkles className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <span>{isHi ? '100% फ्री प्लान और लिमिट्स की पूरी जानकारी' : '100% Free Tier Breakdown & Limits'}</span>
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-emerald-900 sm:text-sm dark:text-emerald-100">
              {isHi ? model.freeTierHi : model.freeTierEn}
            </p>
          </section>

          {/* Step-by-Step Guide */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 dark:border-slate-800 dark:bg-[#0F172A]">
            <h2 className="font-display text-base font-extrabold text-slate-900 sm:text-lg dark:text-white">
              {isHi ? `${model.name} शुरू कैसे करें — स्टेप-बाय-स्टेप गाइड` : `How to Start Using ${model.name} Step-by-Step`}
            </h2>
            <ol className="mt-3.5 space-y-3">
              {(isHi ? model.quickStartStepsHi : model.quickStartStepsEn).map((step, i) => (
                <li
                  key={i}
                  className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/75 p-3 text-xs leading-relaxed text-slate-800 sm:text-sm dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-200"
                >
                  <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#007DA8] font-mono-tabular text-xs font-extrabold text-white dark:bg-[#01E8FC] dark:text-slate-950">
                    {i + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </section>

          {/* Best Use Cases */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 dark:border-slate-800 dark:bg-[#0F172A]">
            <h2 className="font-display text-base font-extrabold text-slate-900 sm:text-lg dark:text-white">
              {isHi ? 'यह AI मॉडल किन कामों के लिए सबसे बेस्ट है?' : 'Best Practical Use Cases'}
            </h2>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {(isHi ? model.bestForHi : model.bestForEn).map((item) => (
                <div
                  key={item}
                  className="flex items-center gap-2 rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-2.5 text-xs font-semibold text-slate-800 sm:text-[13px] dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-200"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </section>

          {/* Ready-to-Copy Practical Prompts */}
          <section className="rounded-2xl border border-cyan-200/80 bg-cyan-50/40 p-4 sm:p-6 dark:border-cyan-900/60 dark:bg-cyan-950/20">
            <h2 className="font-display text-base font-extrabold text-slate-900 sm:text-lg dark:text-white">
              {isHi ? '1-Click कॉपी प्रॉम्प्ट्स (सीधे चलाकर देखें)' : 'Ready-to-Copy Starter Prompts'}
            </h2>
            <div className="mt-3 space-y-3">
              {starterPrompts.map((pr) => (
                <div
                  key={pr.id}
                  className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-[#0F172A]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#007DA8] dark:text-[#01E8FC]">
                      {isHi ? pr.titleHi : pr.titleEn}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopy(pr.text, pr.id)}
                      className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#007DA8] px-3 text-[11px] font-bold text-white hover:bg-[#006284] dark:bg-[#01E8FC] dark:text-slate-950 cursor-pointer"
                    >
                      {copiedId === pr.id ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{copiedId === pr.id ? (isHi ? 'कॉपी हुआ' : 'Copied') : isHi ? 'कॉपी करें' : 'Copy'}</span>
                    </button>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    {pr.text}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Pro Tips for Indian Users */}
          <section className="rounded-2xl border border-amber-200/80 bg-amber-50/50 p-4 sm:p-5 dark:border-amber-900/50 dark:bg-amber-950/20">
            <h2 className="flex items-center gap-2 font-display text-sm font-extrabold text-amber-950 sm:text-base dark:text-amber-200">
              <Lightbulb className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              <span>{isHi ? 'भारतीय यूज़र्स के लिए स्मार्ट फ्री टिप्स' : 'Pro Tips for Free Tier Optimization'}</span>
            </h2>
            <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-amber-950/90 sm:text-[13px] dark:text-amber-100/90">
              <li>• {isHi ? 'हमेशा स्पष्ट लक्ष्य + भाषा (जैसे "आसान हिंदी-इंग्लिश में पॉइंट्स में बताओ") लिखें ताकि कम प्रॉम्प्ट में सटीक जवाब मिले।' : 'Specify exact format and language ("in clear bullet points") to get accurate output on your first prompt.'}</li>
              <li>• {isHi ? 'सरकारी नौकरी तिथियाँ, विज्ञापन संख्या या कानूनी तथ्य हमेशा आधिकारिक वेबसाइट या NextGenEra पोर्टल से क्रॉस-चेक करें।' : 'Always cross-verify exam dates, vacancy counts, and official notices against official portals.'}</li>
              <li>• {isHi ? 'कभी भी अपना OTP, आधार नंबर, बैंक पासवर्ड या निजी दस्तावेज़ किसी भी पब्लिक AI चैट में पेस्ट न करें।' : 'Never paste personal OTPs, Aadhaar numbers, or banking passwords into any public AI chat.'}</li>
            </ul>
          </section>

          {/* Prev / Next Navigation */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
            {prevModel ? (
              <button
                type="button"
                onClick={() => navigate(`/ai-hub/model/${prevModel.slug}`)}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-left text-xs font-bold text-slate-800 hover:border-[#007DA8] hover:text-[#007DA8] dark:border-slate-800 dark:bg-[#0F172A] dark:text-slate-200 dark:hover:text-[#01E8FC] cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4 shrink-0" />
                <span className="truncate max-w-[160px] sm:max-w-[220px]">{prevModel.name}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate('/ai-hub?tab=models')}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 hover:border-[#007DA8] dark:border-slate-800 dark:bg-[#0F172A] dark:text-slate-200 cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4 shrink-0" />
                <span>{isHi ? 'सभी AI मॉडल्स' : 'All AI Models'}</span>
              </button>
            )}
            {nextModel && (
              <button
                type="button"
                onClick={() => navigate(`/ai-hub/model/${nextModel.slug}`)}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-right text-xs font-bold text-slate-800 hover:border-[#007DA8] hover:text-[#007DA8] dark:border-slate-800 dark:bg-[#0F172A] dark:text-slate-200 dark:hover:text-[#01E8FC] cursor-pointer"
              >
                <span className="truncate max-w-[160px] sm:max-w-[220px]">{nextModel.name}</span>
                <ArrowRight className="h-4 w-4 shrink-0" />
              </button>
            )}
          </div>
        </article>

        {/* Sticky Sidebar */}
        <aside className="space-y-4 lg:col-span-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0F172A] lg:sticky lg:top-20">
            <h2 className="flex items-center gap-1.5 font-display text-sm font-extrabold text-slate-900 dark:text-white">
              <Cpu className="h-4 w-4 text-[#007DA8] dark:text-[#01E8FC]" />
              <span>{isHi ? 'क्विक समरी' : 'Quick Model Specs'}</span>
            </h2>
            <dl className="mt-3 space-y-2 text-xs">
              <div className="flex justify-between gap-2 border-b border-slate-100 pb-2 dark:border-slate-800">
                <dt className="text-slate-500">{isHi ? 'निर्माता' : 'Maker'}</dt>
                <dd className="font-bold text-slate-900 dark:text-white text-right">{model.maker}</dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-slate-100 pb-2 dark:border-slate-800">
                <dt className="text-slate-500">{isHi ? 'देश / क्षेत्र' : 'Region'}</dt>
                <dd className="font-bold text-slate-900 dark:text-white">{model.country}</dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-slate-100 pb-2 dark:border-slate-800">
                <dt className="text-slate-500">{isHi ? 'हिंदी सपोर्ट' : 'Hindi Support'}</dt>
                <dd className="font-bold text-emerald-700 dark:text-emerald-400">
                  {model.supportsHindiIndianLang ? (isHi ? 'हाँ (उपलब्ध)' : 'Yes') : isHi ? 'बेसिक' : 'Basic'}
                </dd>
              </div>
              <div className="flex justify-between gap-2 pb-1">
                <dt className="text-slate-500">{isHi ? 'MCP / कनेक्टर' : 'MCP / Connectors'}</dt>
                <dd className="font-bold text-slate-900 dark:text-white">
                  {model.supportsMcpOrConnectors ? (isHi ? 'हाँ' : 'Supported') : isHi ? 'वेब / ऐप' : 'Web / App'}
                </dd>
              </div>
            </dl>

            <a
              href={model.officialUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-[#007DA8] text-xs font-bold text-white hover:bg-[#006284] dark:bg-[#01E8FC] dark:text-slate-950"
            >
              <Globe className="h-3.5 w-3.5" />
              <span>{isHi ? 'ऑफिशियल फ्री लिंक खोलें' : 'Launch Official Free Link'}</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>

            {relatedModels.length > 0 && (
              <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
                <h3 className="font-display text-xs font-extrabold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  {isHi ? 'संबंधित फ्री AI मॉडल्स' : 'Related Free AI Models'}
                </h3>
                <div className="mt-2.5 space-y-2">
                  {relatedModels.map((rm) => (
                    <a
                      key={rm.slug}
                      href={`/ai-hub/model/${rm.slug}`}
                      onClick={(e) => {
                        e.preventDefault();
                        navigate(`/ai-hub/model/${rm.slug}`);
                      }}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-2 text-xs font-bold text-slate-800 transition-colors hover:border-[#007DA8] hover:text-[#007DA8] dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-200 dark:hover:text-[#01E8FC]"
                    >
                      <span className="truncate">{rm.name}</span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};

interface TopicDetailProps {
  topic: AiHubTopic;
  subject?: AiHubSubject;
  allTopics: AiHubTopic[];
}

export const AiTopicFullLessonPage: React.FC<TopicDetailProps> = ({ topic, subject, allTopics }) => {
  const { lang, navigate, isBookmarked, toggleBookmark, shareItem, showToast } = useApp();
  const isHi = isHindiLike(lang);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    applyRouteSeo({
      title: `${isHi ? topic.titleHi : topic.titleEn} — Free AI Hub Lesson`,
      description: isHi ? topic.summaryHi : topic.summaryEn,
      canonicalPath: `/ai-hub/subject/${topic.subjectSlug}/topic/${topic.slug}`,
    });
  }, [topic, isHi]);

  const subjectTopics = useMemo(
    () => allTopics.filter((t) => t.subjectSlug === topic.subjectSlug).sort((a, b) => a.topicNumber - b.topicNumber),
    [allTopics, topic.subjectSlug]
  );
  const currentIdx = subjectTopics.findIndex((t) => t.slug === topic.slug);
  const prevTopic = currentIdx > 0 ? subjectTopics[currentIdx - 1] : null;
  const nextTopic = currentIdx >= 0 && currentIdx < subjectTopics.length - 1 ? subjectTopics[currentIdx + 1] : null;
  const relatedTopics = subjectTopics.filter((t) => t.slug !== topic.slug).slice(0, 5);

  const starterPrompt =
    topic.promptTemplate ||
    `Act as a patient Indian AI mentor. Teach me "${topic.titleEn}" in simple Hindi-English mix with 100% free tools (${topic.freeToolsUsed.join(', ')}), step-by-step practical examples, and a 5-minute hands-on exercise.`;

  const saved = isBookmarked('ai_topic', topic.id);

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(starterPrompt);
      setCopiedPrompt(true);
      window.setTimeout(() => setCopiedPrompt(false), 2000);
      showToast(isHi ? 'प्रॉम्प्ट कॉपी हो गया!' : 'Prompt copied!', 'success');
    } catch {
      showToast(isHi ? 'कॉपी करने में समस्या आई' : 'Unable to copy', 'error');
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-3 py-4 sm:px-6 sm:py-6" data-testid="ai-topic-full-lesson-page">
      <AiHubBreadcrumbs
        onNavigate={navigate}
        items={[
          { label: isHi ? 'होम' : 'Home', href: '/' },
          { label: 'Free AI Hub', href: '/ai-hub' },
          { label: isHi ? '520+ टॉपिक्स' : 'Learn AI', href: '/ai-hub?tab=topics' },
          {
            label: subject ? (isHi ? subject.titleHi : subject.titleEn) : topic.subjectSlug,
            href: `/ai-hub/subject/${topic.subjectSlug}`,
          },
          { label: `#${topic.topicNumber} ${isHi ? topic.titleHi : topic.titleEn}` },
        ]}
      />

      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
        <article className="min-w-0 space-y-4 sm:space-y-5 lg:col-span-8">
          <header className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0F172A]">
            <div className="h-1.5 w-full bg-[#007DA8] dark:bg-[#01E8FC]" />
            <div className="p-4 sm:p-6">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                <span className="rounded bg-cyan-50 px-2 py-0.5 text-[#007DA8] dark:bg-cyan-950/60 dark:text-[#01E8FC]">
                  Topic #{topic.topicNumber}
                </span>
                <span className="rounded bg-amber-50 px-2 py-0.5 uppercase text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
                  {topic.difficulty}
                </span>
                <span className="rounded bg-emerald-50 px-2 py-0.5 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                  {topic.status === 'ready' ? (isHi ? 'पूरा गाइड तैयार' : 'Full Guide Ready') : isHi ? 'प्रैक्टिकल ब्लूप्रिंट' : 'Practical Blueprint'}
                </span>
              </div>

              <h1 className="mt-2.5 font-display text-xl font-extrabold leading-tight text-slate-900 sm:text-3xl dark:text-white">
                {isHi ? topic.titleHi : topic.titleEn}
              </h1>
              <p className="mt-1 text-xs font-medium text-slate-500 sm:text-sm dark:text-slate-400">
                {isHi ? topic.titleEn : topic.titleHi}
              </p>

              <div className="mt-3.5 rounded-xl bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-800 sm:text-sm dark:bg-slate-900/70 dark:text-slate-200">
                {isHi ? topic.summaryHi : topic.summaryEn}
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3.5 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() =>
                    toggleBookmark({
                      id: topic.id,
                      type: 'ai_topic',
                      slug: topic.slug,
                      titleEn: topic.titleEn,
                      titleHi: topic.titleHi || topic.titleEn,
                      subtitle: subject ? (isHi ? subject.titleHi : subject.titleEn) : topic.subjectSlug,
                    })
                  }
                  className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold cursor-pointer ${
                    saved
                      ? 'border-[#007DA8] bg-cyan-50 text-[#007DA8] dark:border-[#01E8FC] dark:bg-cyan-950/50 dark:text-[#01E8FC]'
                      : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  <Bookmark className="h-3.5 w-3.5" fill={saved ? 'currentColor' : 'none'} />
                  <span>{saved ? (isHi ? 'सेव्ड' : 'Saved') : isHi ? 'ऑफ़लाइन सेव करें' : 'Save Offline'}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void shareItem(
                      isHi ? topic.titleHi : topic.titleEn,
                      `/ai-hub/subject/${topic.subjectSlug}/topic/${topic.slug}`
                    )
                  }
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  <span>{isHi ? 'शेयर करें' : 'Share'}</span>
                </button>
              </div>
              <MicroDateCaption date={topic.updatedAt} lang={lang} className="mt-2" />
            </div>
          </header>

          {/* Main Tutorial Body */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 dark:border-slate-800 dark:bg-[#0F172A]">
            <h2 className="font-display text-base font-extrabold text-slate-900 sm:text-lg dark:text-white">
              {isHi ? 'संपूर्ण गाइड व प्रैक्टिकल समझ' : 'Complete Tutorial & Practical Walkthrough'}
            </h2>
            {topic.fullGuideHi || topic.fullGuideEn ? (
              <div className="mt-3 whitespace-pre-line text-xs leading-7 text-slate-700 sm:text-[15px] dark:text-slate-200">
                {isHi ? topic.fullGuideHi || topic.fullGuideEn : topic.fullGuideEn || topic.fullGuideHi}
              </div>
            ) : (
              <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs leading-relaxed text-amber-950 sm:text-sm dark:border-amber-800/50 dark:bg-amber-950/30 dark:text-amber-200">
                <p className="font-bold">
                  {isHi ? 'प्रैक्टिकल क्विक-स्टार्ट ब्लूप्रिंट:' : 'Practical Quick-Start Blueprint:'}
                </p>
                <p className="mt-1">
                  {isHi
                    ? `इस टॉपिक ("${topic.titleEn}") को अभी 100% फ्री में प्रैक्टिस करने के लिए नीचे दिए गए Free Tools खोलें और 1-Click Starter Prompt कॉपी करके चलाएँ। हमारे AI एजेंट्स इस लेसन का विस्तृत गाइड भी ऑटोमैटिक जोड़ रहे हैं।`
                    : `Practice "${topic.titleEn}" right now 100% free using the recommended free tools and 1-Click Starter Prompt below.`}
                </p>
              </div>
            )}

            {topic.practicalStepsHi && topic.practicalStepsHi.length > 0 && (
              <div className="mt-5">
                <h3 className="font-display text-sm font-extrabold text-slate-900 sm:text-base dark:text-white">
                  {isHi ? 'स्टेप-बाय-स्टेप प्रैक्टिकल अभ्यास' : 'Step-by-Step Practical Exercises'}
                </h3>
                <ol className="mt-2.5 space-y-2">
                  {(isHi ? topic.practicalStepsHi : topic.practicalStepsEn || topic.practicalStepsHi).map((s, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-2.5 rounded-xl border border-slate-100 bg-slate-50/80 p-3 text-xs leading-relaxed text-slate-800 sm:text-sm dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-200"
                    >
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      <span>{s}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </section>

          {/* 1-Click Starter Prompt */}
          <section className="rounded-2xl border border-cyan-200/80 bg-cyan-50/50 p-4 sm:p-5 dark:border-cyan-900 dark:bg-cyan-950/25">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xs font-extrabold text-[#007DA8] sm:text-sm dark:text-[#01E8FC]">
                {isHi ? '1-Click कॉपी प्रॉम्प्ट (किसी भी फ्री AI में पेस्ट करें)' : '1-Click Starter Prompt'}
              </h2>
              <button
                type="button"
                onClick={() => void handleCopyPrompt()}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#007DA8] px-3 text-xs font-bold text-white hover:bg-[#006284] dark:bg-[#01E8FC] dark:text-slate-950 cursor-pointer"
              >
                {copiedPrompt ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedPrompt ? (isHi ? 'कॉपी हुआ' : 'Copied') : isHi ? 'प्रॉम्प्ट कॉपी करें' : 'Copy Prompt'}</span>
              </button>
            </div>
            <p className="mt-2.5 whitespace-pre-wrap rounded-xl bg-white p-3.5 text-xs leading-relaxed text-slate-800 sm:text-[13px] dark:bg-[#0F172A] dark:text-slate-200">
              {starterPrompt}
            </p>
          </section>

          {/* Prev / Next Topic */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
            {prevTopic ? (
              <button
                type="button"
                onClick={() => navigate(`/ai-hub/subject/${prevTopic.subjectSlug}/topic/${prevTopic.slug}`)}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 hover:border-[#007DA8] hover:text-[#007DA8] dark:border-slate-800 dark:bg-[#0F172A] dark:text-slate-200 cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4 shrink-0" />
                <span className="truncate max-w-[180px] sm:max-w-[240px]">#{prevTopic.topicNumber} {isHi ? prevTopic.titleHi : prevTopic.titleEn}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate(`/ai-hub/subject/${topic.subjectSlug}`)}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 hover:border-[#007DA8] dark:border-slate-800 dark:bg-[#0F172A] dark:text-slate-200 cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4 shrink-0" />
                <span>{isHi ? 'विषय सूची पर वापस' : 'Back to Subject'}</span>
              </button>
            )}
            {nextTopic && (
              <button
                type="button"
                onClick={() => navigate(`/ai-hub/subject/${nextTopic.subjectSlug}/topic/${nextTopic.slug}`)}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 hover:border-[#007DA8] hover:text-[#007DA8] dark:border-slate-800 dark:bg-[#0F172A] dark:text-slate-200 cursor-pointer"
              >
                <span className="truncate max-w-[180px] sm:max-w-[240px]">#{nextTopic.topicNumber} {isHi ? nextTopic.titleHi : nextTopic.titleEn}</span>
                <ArrowRight className="h-4 w-4 shrink-0" />
              </button>
            )}
          </div>
        </article>

        {/* Sidebar */}
        <aside className="space-y-4 lg:col-span-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0F172A] lg:sticky lg:top-20">
            <h2 className="flex items-center gap-1.5 font-display text-sm font-extrabold text-slate-900 dark:text-white">
              <BookOpen className="h-4 w-4 text-[#007DA8] dark:text-[#01E8FC]" />
              <span>{isHi ? 'प्रयुक्त 100% फ्री टूल्स' : 'Recommended Free Tools'}</span>
            </h2>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {topic.freeToolsUsed.map((tool) => (
                <span
                  key={tool}
                  className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                >
                  {tool}
                </span>
              ))}
            </div>

            {relatedTopics.length > 0 && (
              <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
                <h3 className="font-display text-xs font-extrabold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  {isHi ? 'इसी विषय के अन्य टॉपिक्स' : 'More Topics in This Subject'}
                </h3>
                <div className="mt-2.5 space-y-2">
                  {relatedTopics.map((rt) => (
                    <a
                      key={rt.slug}
                      href={`/ai-hub/subject/${rt.subjectSlug}/topic/${rt.slug}`}
                      onClick={(e) => {
                        e.preventDefault();
                        navigate(`/ai-hub/subject/${rt.subjectSlug}/topic/${rt.slug}`);
                      }}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-2 text-xs font-semibold text-slate-800 transition-colors hover:border-[#007DA8] hover:text-[#007DA8] dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-200 dark:hover:text-[#01E8FC]"
                    >
                      <span className="truncate">#{rt.topicNumber} {isHi ? rt.titleHi : rt.titleEn}</span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};

interface RecipeDetailProps {
  recipe: FreeAiRecipe;
  allRecipes: FreeAiRecipe[];
}

export const AiRecipeFullGuidePage: React.FC<RecipeDetailProps> = ({ recipe, allRecipes }) => {
  const { lang, navigate, shareItem, showToast } = useApp();
  const isHi = isHindiLike(lang);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    applyRouteSeo({
      title: `${isHi ? recipe.titleHi : recipe.titleEn} — Free AI Playbook`,
      description: isHi ? recipe.summaryHi : recipe.summaryEn,
      canonicalPath: `/ai-hub/guide/${recipe.id}`,
    });
  }, [recipe, isHi]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(recipe.starterPrompt);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
      showToast(isHi ? 'प्रॉम्प्ट कॉपी हो गया!' : 'Prompt copied!', 'success');
    } catch {
      showToast(isHi ? 'कॉपी करने में समस्या आई' : 'Unable to copy', 'error');
    }
  };

  const otherRecipes = allRecipes.filter((r) => r.id !== recipe.id).slice(0, 4);

  return (
    <div className="mx-auto max-w-5xl px-3 py-4 sm:px-6 sm:py-6" data-testid="ai-recipe-full-guide-page">
      <AiHubBreadcrumbs
        onNavigate={navigate}
        items={[
          { label: isHi ? 'होम' : 'Home', href: '/' },
          { label: 'Free AI Hub', href: '/ai-hub' },
          { label: isHi ? 'फ्री प्लेबुक्स' : 'Free Playbooks', href: '/ai-hub?tab=recipes' },
          { label: isHi ? recipe.titleHi : recipe.titleEn },
        ]}
      />

      <article className="space-y-4 sm:space-y-5">
        <header className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0F172A]">
          <div className="h-1.5 w-full bg-[#007DA8] dark:bg-[#01E8FC]" />
          <div className="p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-md bg-cyan-50 px-2.5 py-0.5 text-xs font-extrabold text-[#007DA8] dark:bg-cyan-950/60 dark:text-[#01E8FC]">
                {isHi ? recipe.badgeHi : recipe.badgeEn}
              </span>
              <span className="font-mono-tabular text-xs font-semibold text-slate-500">
                ⏱ {isHi ? recipe.timeHi : recipe.timeEn}
              </span>
            </div>
            <h1 className="mt-2.5 font-display text-xl font-extrabold leading-tight text-slate-900 sm:text-3xl dark:text-white">
              {isHi ? recipe.titleHi : recipe.titleEn}
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-slate-700 sm:text-[15px] dark:text-slate-300">
              {isHi ? recipe.summaryHi : recipe.summaryEn}
            </p>
            <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
              {recipe.freeTools.map((tool) => (
                <span
                  key={tool}
                  className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                >
                  {tool}
                </span>
              ))}
              <button
                type="button"
                onClick={() => void shareItem(isHi ? recipe.titleHi : recipe.titleEn, `/ai-hub/guide/${recipe.id}`)}
                className="ml-auto inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <Share2 className="h-3.5 w-3.5" />
                <span>{isHi ? 'शेयर' : 'Share'}</span>
              </button>
            </div>
          </div>
        </header>

        <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 dark:border-slate-800 dark:bg-[#0F172A]">
          <h2 className="flex items-center gap-2 font-display text-base font-extrabold text-slate-900 sm:text-lg dark:text-white">
            <Wrench className="h-4 w-4 text-[#007DA8] dark:text-[#01E8FC]" />
            <span>{isHi ? 'स्टेप-बाय-स्टेप फ्री ब्लूप्रिंट' : 'Step-by-Step Zero-Cost Blueprint'}</span>
          </h2>
          <ol className="mt-3.5 space-y-3">
            {(isHi ? recipe.stepsHi : recipe.stepsEn).map((step, idx) => (
              <li
                key={idx}
                className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/80 p-3.5 text-xs leading-relaxed text-slate-800 sm:text-sm dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-200"
              >
                <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#007DA8] font-mono-tabular text-xs font-extrabold text-white dark:bg-[#01E8FC] dark:text-slate-950">
                  {idx + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="rounded-2xl border border-cyan-200/80 bg-cyan-50/50 p-4 sm:p-6 dark:border-cyan-900 dark:bg-cyan-950/25">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-extrabold text-[#007DA8] sm:text-sm dark:text-[#01E8FC]">
              {isHi ? '1-Click कॉपी Starter Prompt' : '1-Click Copy Starter Prompt'}
            </h2>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#007DA8] px-3 text-xs font-bold text-white hover:bg-[#006284] dark:bg-[#01E8FC] dark:text-slate-950 cursor-pointer"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? (isHi ? 'कॉपी हुआ' : 'Copied') : isHi ? 'कॉपी करें' : 'Copy Prompt'}</span>
            </button>
          </div>
          <p className="mt-2.5 whitespace-pre-wrap rounded-xl bg-white p-3.5 text-xs leading-relaxed text-slate-800 sm:text-[13px] dark:bg-[#0F172A] dark:text-slate-200">
            {recipe.starterPrompt}
          </p>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-[#0F172A]">
          <h2 className="font-display text-sm font-extrabold text-slate-900 dark:text-white">
            {isHi ? 'अन्य 100% फ्री AI प्लेबुक्स' : 'More 100% Free AI Playbooks'}
          </h2>
          <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
            {otherRecipes.map((r) => (
              <a
                key={r.id}
                href={`/ai-hub/guide/${r.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(`/ai-hub/guide/${r.id}`);
                }}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/80 px-3.5 py-2.5 text-xs font-bold text-slate-800 transition-colors hover:border-[#007DA8] hover:text-[#007DA8] dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-200 dark:hover:text-[#01E8FC]"
              >
                <span className="line-clamp-1">{isHi ? r.titleHi : r.titleEn}</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0" />
              </a>
            ))}
          </div>
        </section>
      </article>
    </div>
  );
};
