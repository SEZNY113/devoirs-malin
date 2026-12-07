import {
  Award,
  BookOpen,
  CheckSquare,
  Edit3,
  ListChecks,
  Mic,
  Play,
  Smartphone,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { HomeworkHelper } from './components/HomeworkHelper';
import { HuaweiInstallPanel } from './components/HuaweiInstallPanel';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { QuizRunner } from './components/QuizRunner';
import { BUILT_IN_QUESTIONS, filterQuestions } from './data/questionBank';
import { useLocalProfiles } from './hooks/useLocalProfiles';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import {
  GRADES,
  QUESTION_TYPE_LABELS,
  SUBJECTS,
  type Question,
  type QuestionType,
  type SubjectName,
} from './types';

type AppTab = 'revise' | 'homework' | 'progress' | 'huawei';

export default function App() {
  const isOnline = useOnlineStatus();
  const {
    profiles,
    activeProfile,
    setActiveProfileId,
    addProfile,
    updateProfileGrade,
    removeProfile,
    sessions,
    recordSession,
  } = useLocalProfiles();

  const [activeTab, setActiveTab] = useState<AppTab>('revise');
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<QuestionType | 'all'>('all');
  const [mascotFailed, setMascotFailed] = useState(false);

  const [activeQuiz, setActiveQuiz] = useState<{
    questions: Question[];
    title: string;
    subject: SubjectName | 'Mix';
    source: 'integrated' | 'ai';
  } | null>(null);

  const gradeQuestions = useMemo(
    () =>
      filterQuestions(
        activeProfile.grade,
        'Mix',
        selectedTypeFilter === 'all' ? undefined : [selectedTypeFilter]
      ),
    [activeProfile.grade, selectedTypeFilter]
  );

  const profileSessions = useMemo(
    () => sessions.filter((s) => s.profileId === activeProfile.id),
    [sessions, activeProfile.id]
  );

  const startIntegratedQuiz = (subject: SubjectName | 'Mix') => {
    const list = filterQuestions(
      activeProfile.grade,
      subject,
      selectedTypeFilter === 'all' ? undefined : [selectedTypeFilter]
    );
    const fallbackList =
      list.length > 0 ? list : filterQuestions(activeProfile.grade, subject);
    if (fallbackList.length === 0) return;

    setActiveQuiz({
      questions: fallbackList,
      title: subject === 'Mix' ? 'Série complète' : subject,
      subject,
      source: 'integrated',
    });
  };

  const handleStartAiQuiz = (questions: Question[], title: string) => {
    setActiveQuiz({
      questions,
      title,
      subject: questions[0]?.subject || 'Mix',
      source: 'ai',
    });
    setActiveTab('revise');
  };

  const handleFinishQuiz = (score: number, total: number, starsEarned: number) => {
    if (!activeQuiz) return;
    recordSession({
      profileId: activeProfile.id,
      grade: activeProfile.grade,
      subject: activeQuiz.subject,
      topic: activeQuiz.title,
      score,
      total,
      starsEarned,
      source: activeQuiz.source,
    });
  };

  const formatDate = (iso: string) => {
    try {
      return new Intl.DateTimeFormat('fr-FR', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(iso));
    } catch {
      return '';
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-20 md:pb-10">
      {/* Top Bar Contract: Brand — 4 Single-line Nav Links — 1 Primary Action */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => {
              setActiveQuiz(null);
              setActiveTab('revise');
            }}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 font-display"
          >
            Cahier Malin
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => {
                setActiveQuiz(null);
                setActiveTab('revise');
              }}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'revise'
                  ? 'text-blue-600 font-semibold border-b-2 border-blue-600'
                  : 'hover:text-slate-900'
              }`}
            >
              Réviser
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveQuiz(null);
                setActiveTab('homework');
              }}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'homework'
                  ? 'text-blue-600 font-semibold border-b-2 border-blue-600'
                  : 'hover:text-slate-900'
              }`}
            >
              Devoirs IA
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveQuiz(null);
                setActiveTab('progress');
              }}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'progress'
                  ? 'text-blue-600 font-semibold border-b-2 border-blue-600'
                  : 'hover:text-slate-900'
              }`}
            >
              Progrès
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveQuiz(null);
                setActiveTab('huawei');
              }}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'huawei'
                  ? 'text-blue-600 font-semibold border-b-2 border-blue-600'
                  : 'hover:text-slate-900'
              }`}
            >
              Huawei & Profils
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <div className="md:hidden">
              <select
                aria-label="Choisir le profil enfant"
                value={activeProfile.id}
                onChange={(e) => {
                  setActiveProfileId(e.target.value);
                  setActiveQuiz(null);
                }}
                className="min-h-[36px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-800"
              >
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.grade})
                  </option>
                ))}
              </select>
            </div>
            <div className="hidden md:block">
              <PWAInstallButton
                onOpenInstallGuide={() => {
                  setActiveQuiz(null);
                  setActiveTab('huawei');
                }}
              />
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-5 sm:px-6 sm:py-8">
        {activeQuiz ? (
          <QuizRunner
            questions={activeQuiz.questions}
            title={activeQuiz.title}
            source={activeQuiz.source}
            isOnline={isOnline}
            onFinish={handleFinishQuiz}
            onExit={() => setActiveQuiz(null)}
          />
        ) : (
          <>
            {activeTab === 'revise' && (
              <div className="space-y-8">
                {/* Welcome & Grade Selection Workspace */}
                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                  <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                    <div className="flex items-center gap-4">
                      <div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
                        {!mascotFailed ? (
                          <img
                            src="/src/assets/images/cahier_malin_mascot_1796679107143.jpg"
                            alt="Chouette mascotte Cahier Malin sur un cahier d’écolier"
                            referrerPolicy="no-referrer"
                            onError={() => setMascotFailed(true)}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-blue-600">
                            <BookOpen className="h-9 w-9" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-slate-500">
                          {activeProfile.name} · {activeProfile.grade} ·{' '}
                          <span className="tabular-nums">{activeProfile.stars} étoiles</span>
                        </p>
                        <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-slate-900 text-balance sm:text-3xl">
                          Prêt pour réviser en {activeProfile.grade} ?
                        </h1>
                        <p className="mt-1 text-sm text-slate-600">
                          QCM, cases à cocher, écriture et dictée vocale du CE2 à la 3ème.
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center shrink-0">
                      <button
                        type="button"
                        onClick={() => startIntegratedQuiz('Mix')}
                        className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 active:scale-[0.98] whitespace-nowrap"
                      >
                        <Play className="h-4 w-4 fill-current" />
                        Série rapide ({gradeQuestions.length} questions)
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('homework')}
                        className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                      >
                        <Sparkles className="h-4 w-4 text-amber-600" />
                        Série IA sur mesure
                      </button>
                    </div>
                  </div>

                  {/* Quick Grade Switcher (CE2 -> 3ème) */}
                  <div className="mt-6 border-t border-slate-100 pt-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                      <span className="text-xs font-semibold text-slate-700">
                        Niveau scolaire ({activeProfile.name})
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveTab('huawei')}
                        className="text-xs font-semibold text-blue-600 hover:underline"
                      >
                        Changer d’enfant ({profiles.length})
                      </button>
                    </div>
                    <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
                      {GRADES.map((g) => {
                        const active = activeProfile.grade === g;
                        return (
                          <button
                            key={g}
                            type="button"
                            onClick={() => updateProfileGrade(activeProfile.id, g)}
                            className={`min-h-[44px] rounded-xl text-sm font-semibold transition-colors ${
                              active
                                ? 'bg-slate-900 text-white'
                                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                            }`}
                          >
                            {g}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </section>

                {/* Question Format Filter */}
                <section className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-lg font-bold text-slate-900">
                      Choisis une matière ou un format
                    </h2>
                    <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-slate-200/70 p-1">
                      {(
                        [
                          { id: 'all', label: 'Tous', icon: ListChecks },
                          { id: 'qcm', label: 'QCM', icon: ListChecks },
                          { id: 'coche', label: 'À cocher', icon: CheckSquare },
                          { id: 'ecrire', label: 'À écrire', icon: Edit3 },
                          { id: 'voix', label: 'À la voix', icon: Mic },
                        ] as const
                      ).map((item) => {
                        const Icon = item.icon;
                        const active = selectedTypeFilter === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setSelectedTypeFilter(item.id)}
                            className={`flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                              active
                                ? 'bg-white text-slate-900 shadow-sm'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            <Icon className="h-3.5 w-3.5" />
                            {item.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Subject Cards Grid */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {SUBJECTS.map((subj) => {
                      const matching = filterQuestions(
                        activeProfile.grade,
                        subj,
                        selectedTypeFilter === 'all'
                          ? undefined
                          : [selectedTypeFilter]
                      );
                      const totalForSubj = BUILT_IN_QUESTIONS.filter(
                        (q) => q.grade === activeProfile.grade && q.subject === subj
                      ).length;

                      return (
                        <button
                          key={subj}
                          type="button"
                          onClick={() => startIntegratedQuiz(subj)}
                          className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-blue-500 active:scale-[0.99]"
                        >
                          <div>
                            <p className="text-xs font-medium text-slate-500 tabular-nums">
                              {activeProfile.grade} ·{' '}
                              {matching.length > 0
                                ? `${matching.length} question${matching.length > 1 ? 's' : ''}`
                                : `${totalForSubj} intégrée${totalForSubj > 1 ? 's' : ''}`}
                              {selectedTypeFilter !== 'all'
                                ? ` · ${QUESTION_TYPE_LABELS[selectedTypeFilter]}`
                                : ''}
                            </p>
                            <h3 className="mt-1.5 text-lg font-bold text-slate-900 group-hover:text-blue-600">
                              {subj}
                            </h3>
                            <p className="mt-1 text-xs text-slate-600">
                              {matching[0]?.topic || 'Programme officiel'}
                            </p>
                          </div>

                          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-semibold text-blue-600">
                            <span>Commencer la série</span>
                            <Play className="h-3.5 w-3.5 fill-current" />
                          </div>
                        </button>
                      );
                    })}

                    {/* AI Custom Card */}
                    <button
                      type="button"
                      onClick={() => setActiveTab('homework')}
                      className="flex flex-col justify-between rounded-2xl border border-dashed border-blue-300 bg-blue-50/50 p-5 text-left transition-colors hover:border-blue-600 hover:bg-blue-50 active:scale-[0.99]"
                    >
                      <div>
                        <p className="text-xs font-medium text-blue-700">
                          Google AI Studio · Gratuit
                        </p>
                        <h3 className="mt-1.5 text-lg font-bold text-slate-900">
                          Sujet de devoir libre
                        </h3>
                        <p className="mt-1 text-xs text-slate-600">
                          Génère une nouvelle série sur n’importe quel chapitre ou demande un coup de pouce.
                        </p>
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-blue-100 pt-3 text-xs font-semibold text-blue-700">
                        <span>Ouvrir l’assistant devoirs</span>
                        <Sparkles className="h-3.5 w-3.5" />
                      </div>
                    </button>
                  </div>
                </section>
              </div>
            )}

            {activeTab === 'homework' && (
              <HomeworkHelper
                grade={activeProfile.grade}
                isOnline={isOnline}
                onStartGeneratedQuiz={handleStartAiQuiz}
              />
            )}

            {activeTab === 'progress' && (
              <div className="space-y-6">
                <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <p className="text-xs font-medium text-slate-500">
                      Élève actif · {activeProfile.grade}
                    </p>
                    <p className="mt-1 text-2xl font-bold text-slate-900">
                      {activeProfile.name}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <p className="text-xs font-medium text-slate-500">
                      Étoiles gagnées
                    </p>
                    <p className="mt-1 flex items-center gap-2 text-2xl font-bold text-amber-600 tabular-nums">
                      <Award className="h-6 w-6" />
                      {activeProfile.stars}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <p className="text-xs font-medium text-slate-500">
                      Séries réussies d’affilée
                    </p>
                    <p className="mt-1 flex items-center gap-2 text-2xl font-bold text-emerald-600 tabular-nums">
                      <TrendingUp className="h-6 w-6" />
                      {activeProfile.streak}
                    </p>
                  </div>
                </section>

                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <h2 className="text-lg font-bold text-slate-900">
                    Historique récent de {activeProfile.name}
                  </h2>

                  {profileSessions.length === 0 ? (
                    <div className="mt-4 rounded-xl bg-slate-50 p-6 text-center">
                      <p className="text-sm text-slate-600">
                        Aucune série terminée pour le moment. Lance ton premier exercice dans « Réviser » !
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveTab('revise')}
                        className="mt-3 min-h-[44px] rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
                      >
                        Commencer à réviser
                      </button>
                    </div>
                  ) : (
                    <div className="mt-4 divide-y divide-slate-100">
                      {profileSessions.map((session) => (
                        <div
                          key={session.id}
                          className="flex items-center justify-between gap-4 py-3.5"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-900">
                              {session.topic}
                            </p>
                            <p className="text-xs text-slate-500">
                              {session.grade} · {session.subject} ·{' '}
                              {session.source === 'ai' ? 'Série IA' : 'Intégrée'} ·{' '}
                              {formatDate(session.dateIso)}
                            </p>
                          </div>
                          <div className="shrink-0 text-right tabular-nums">
                            <p className="text-sm font-bold text-slate-900">
                              {session.score} / {session.total}
                            </p>
                            <p className="text-xs font-semibold text-amber-600">
                              +{session.starsEarned} étoiles
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            )}

            {activeTab === 'huawei' && (
              <HuaweiInstallPanel
                profiles={profiles}
                activeProfile={activeProfile}
                onSelectProfile={(id) => setActiveProfileId(id)}
                onAddProfile={addProfile}
                onUpdateGrade={updateProfileGrade}
                onRemoveProfile={removeProfile}
              />
            )}
          </>
        )}
      </main>

      <OfflineIndicator />

      {/* Mobile Bottom Tab Bar (Thumb Zone for Huawei ALE-L21) */}
      <nav
        aria-label="Navigation principale mobile"
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-sm pb-safe md:hidden"
      >
        <div className="grid h-16 grid-cols-4 items-center">
          {(
            [
              { id: 'revise', label: 'Réviser', icon: BookOpen },
              { id: 'homework', label: 'Devoirs IA', icon: Sparkles },
              { id: 'progress', label: 'Progrès', icon: Award },
              { id: 'huawei', label: 'Huawei', icon: Smartphone },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id && !activeQuiz;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveQuiz(null);
                  setActiveTab(tab.id);
                }}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 ${
                  active ? 'text-blue-600' : 'text-slate-500'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="text-[11px] font-semibold tracking-tight">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
