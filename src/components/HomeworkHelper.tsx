import { BookOpen, Loader2, Sparkles, Wand2 } from 'lucide-react';
import React, { useState } from 'react';
import {
  QUESTION_TYPE_LABELS,
  SUBJECTS,
  type GradeLevel,
  type Question,
  type QuestionType,
  type SubjectName,
} from '../types';

interface HomeworkHelperProps {
  grade: GradeLevel;
  isOnline: boolean;
  onStartGeneratedQuiz: (questions: Question[], title: string) => void;
}

export const HomeworkHelper: React.FC<HomeworkHelperProps> = ({
  grade,
  isOnline,
  onStartGeneratedQuiz,
}) => {
  const [subject, setSubject] = useState<SubjectName>('Mathématiques');
  const [topic, setTopic] = useState('');
  const [count, setCount] = useState(5);
  const [selectedTypes, setSelectedTypes] = useState<QuestionType[]>([
    'qcm',
    'coche',
    'ecrire',
    'voix',
  ]);
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);

  const [homeworkText, setHomeworkText] = useState('');
  const [helpMode, setHelpMode] = useState<'hint' | 'explain'>('hint');
  const [helpLoading, setHelpLoading] = useState(false);
  const [helpReply, setHelpReply] = useState<string | null>(null);
  const [helpError, setHelpError] = useState<string | null>(null);

  const [bannerFailed, setBannerFailed] = useState(false);

  const toggleType = (type: QuestionType) => {
    setSelectedTypes((prev) => {
      if (prev.includes(type)) {
        return prev.length > 1 ? prev.filter((t) => t !== type) : prev;
      }
      return [...prev, type];
    });
  };

  const handleGenerateSeries = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOnline) {
      setGenError('Tu es hors-ligne : utilise l’onglet « Réviser » pour les séries intégrées.');
      return;
    }
    setGenerating(true);
    setGenError(null);

    try {
      const res = await fetch('/api/questions/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          grade,
          subject,
          topic: topic.trim(),
          count,
          preferredTypes: selectedTypes,
        }),
      });
      const data = (await res.json()) as { questions?: Question[]; error?: string };
      if (!res.ok || !data.questions || data.questions.length === 0) {
        throw new Error(data.error || 'Impossible de générer la série.');
      }
      onStartGeneratedQuiz(
        data.questions,
        topic.trim() ? `${subject} · ${topic.trim()}` : `${subject} · ${grade}`
      );
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'Erreur lors de la génération.');
    } finally {
      setGenerating(false);
    }
  };

  const handleAskHelp = async (mode: 'hint' | 'explain') => {
    if (!homeworkText.trim()) return;
    if (!isOnline) {
      setHelpError('Connexion Internet requise pour l’aide personnalisée aux devoirs.');
      return;
    }
    setHelpMode(mode);
    setHelpLoading(true);
    setHelpError(null);
    setHelpReply(null);

    try {
      const res = await fetch('/api/homework/help', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          grade,
          subject,
          problemText: homeworkText.trim(),
          mode,
        }),
      });
      const data = (await res.json()) as { reply?: string; error?: string };
      if (!res.ok || !data.reply) {
        throw new Error(data.error || 'Erreur lors de l’aide aux devoirs.');
      }
      setHelpReply(data.reply);
    } catch (err) {
      setHelpError(err instanceof Error ? err.message : 'Erreur réseau.');
    } finally {
      setHelpLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-start">
      {/* Column 1: Custom AI Question Series Generator */}
      <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
        <div className="relative h-36 w-full bg-slate-100 overflow-hidden">
          {!bannerFailed ? (
            <img
              src="/src/assets/images/homework_study_banner_1796679108179.jpg"
              alt="Bureau d’écolier organisé avec cahier, règle et compas"
              referrerPolicy="no-referrer"
              loading="lazy"
              onError={() => setBannerFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-slate-100 text-slate-400">
              <BookOpen className="h-10 w-10" />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-900/75 via-slate-900/30 to-transparent" />
          <div className="absolute bottom-3 left-4 right-4 text-white">
            <p className="text-xs font-medium text-slate-200">
              Google AI Studio · Programme {grade}
            </p>
            <h2 className="text-lg font-bold">
              Créer une série de révision sur mesure
            </h2>
          </div>
        </div>

        <form onSubmit={(e) => void handleGenerateSeries(e)} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              Matière
            </label>
            <div className="flex flex-wrap gap-2">
              {SUBJECTS.map((subj) => (
                <button
                  key={subj}
                  type="button"
                  onClick={() => setSubject(subj)}
                  className={`min-h-[40px] rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    subject === subj
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {subj}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="ai-topic-input"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Chapitre ou thème du devoir (optionnel)
            </label>
            <input
              id="ai-topic-input"
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Ex : les fractions, l’imparfait, Pythagore, la Révolution..."
              className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-700 mb-2">
              Formats de questions à mélanger
            </span>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(['qcm', 'coche', 'ecrire', 'voix'] as QuestionType[]).map((qt) => {
                const active = selectedTypes.includes(qt);
                return (
                  <button
                    key={qt}
                    type="button"
                    onClick={() => toggleType(qt)}
                    className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                      active
                        ? 'border-blue-600 bg-blue-50 text-blue-800'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {QUESTION_TYPE_LABELS[qt]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 pt-1">
            <label htmlFor="question-count" className="text-xs font-semibold text-slate-700">
              Nombre de questions : <span className="tabular-nums text-blue-600">{count}</span>
            </label>
            <input
              id="question-count"
              type="range"
              min={3}
              max={8}
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
              className="w-36 accent-blue-600"
            />
          </div>

          {genError && (
            <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-800">
              {genError}
            </p>
          )}

          <button
            type="submit"
            disabled={generating}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {generating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Préparation des {count} questions…
              </>
            ) : (
              <>
                <Wand2 className="h-4 w-4" />
                Lancer la série IA ({grade})
              </>
            )}
          </button>
        </form>
      </section>

      {/* Column 2: Guided Homework Helper ("Coup de pouce devoirs") */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Accompagnement pas à pas · {grade}
          </p>
          <h2 className="text-lg font-bold text-slate-900">
            Coup de pouce pour un devoir bloqué
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Recopie l’énoncé de ton cahier : l’assistant t’explique la méthode sans tricher à ta place.
          </p>
        </div>

        <textarea
          value={homeworkText}
          onChange={(e) => setHomeworkText(e.target.value)}
          rows={4}
          placeholder="Ex : « Un train part à 14h20 et arrive à 16h05. Combien de temps a duré le trajet ? »"
          className="w-full rounded-xl border border-slate-300 bg-white p-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
        />

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            disabled={helpLoading || !homeworkText.trim()}
            onClick={() => void handleAskHelp('hint')}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
          >
            {helpLoading && helpMode === 'hint' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4 text-amber-600" />
            )}
            Donne-moi un indice
          </button>
          <button
            type="button"
            disabled={helpLoading || !homeworkText.trim()}
            onClick={() => void handleAskHelp('explain')}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {helpLoading && helpMode === 'explain' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <BookOpen className="h-4 w-4" />
            )}
            Explique la méthode
          </button>
        </div>

        {helpError && (
          <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-800">
            {helpError}
          </p>
        )}

        {helpReply && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-semibold text-blue-700 mb-1.5">
              Conseil du professeur ({subject} · {grade})
            </p>
            <div className="whitespace-pre-line text-sm leading-relaxed text-slate-800">
              {helpReply}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
