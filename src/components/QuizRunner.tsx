import {
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  HelpCircle,
  Loader2,
  RotateCcw,
  Volume2,
  XCircle,
} from 'lucide-react';
import React, { useState } from 'react';
import { QUESTION_TYPE_LABELS, type Question } from '../types';
import { VoiceRecorderInput } from './VoiceRecorderInput';

interface QuizRunnerProps {
  questions: Question[];
  title: string;
  source: 'integrated' | 'ai';
  isOnline: boolean;
  onFinish: (score: number, total: number, starsEarned: number) => void;
  onExit: () => void;
}

function normalizeAnswer(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[.,!?;:'"«»()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export const QuizRunner: React.FC<QuizRunnerProps> = ({
  questions,
  title,
  source,
  isOnline,
  onFinish,
  onExit,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedQcm, setSelectedQcm] = useState<number | null>(null);
  const [selectedCoche, setSelectedCoche] = useState<number[]>([]);
  const [textAnswer, setTextAnswer] = useState('');
  const [showHint, setShowHint] = useState(false);
  const [checking, setChecking] = useState(false);
  const [feedback, setFeedback] = useState<{
    isCorrect: boolean;
    message: string;
  } | null>(null);
  const [score, setScore] = useState(0);
  const [completed, setCompleted] = useState(false);

  const currentQuestion = questions[currentIndex];

  if (!currentQuestion) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center">
        <p className="text-base font-semibold text-slate-900">
          Aucune question disponible pour cette sélection.
        </p>
        <button
          type="button"
          onClick={onExit}
          className="mt-4 min-h-[48px] rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-700"
        >
          Retour aux matières
        </button>
      </div>
    );
  }

  const speakQuestion = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(currentQuestion.prompt);
    utterance.lang = 'fr-FR';
    utterance.rate = 0.95;
    window.speechSynthesis.speak(utterance);
  };

  const toggleCheckboxOption = (idx: number) => {
    if (feedback) return;
    setSelectedCoche((prev) =>
      prev.includes(idx) ? prev.filter((item) => item !== idx) : [...prev, idx]
    );
  };

  const canSubmit = () => {
    if (feedback || checking) return false;
    if (currentQuestion.type === 'qcm') return selectedQcm !== null;
    if (currentQuestion.type === 'coche') return selectedCoche.length > 0;
    return textAnswer.trim().length > 0;
  };

  const handleValidate = async () => {
    if (!canSubmit()) return;

    if (currentQuestion.type === 'qcm') {
      const isCorrect = selectedQcm === currentQuestion.correctIndex;
      if (isCorrect) setScore((s) => s + 1);
      setFeedback({
        isCorrect,
        message: currentQuestion.explanation,
      });
      return;
    }

    if (currentQuestion.type === 'coche') {
      const expected = [...currentQuestion.correctIndices].sort((a, b) => a - b);
      const chosen = [...selectedCoche].sort((a, b) => a - b);
      const isCorrect =
        expected.length === chosen.length &&
        expected.every((val, i) => val === chosen[i]);
      if (isCorrect) setScore((s) => s + 1);
      setFeedback({
        isCorrect,
        message: currentQuestion.explanation,
      });
      return;
    }

    // For 'ecrire' and 'voix': fast local check first, then Gemini pedagogical evaluation if online
    const normalizedUser = normalizeAnswer(textAnswer);
    const exactMatch = currentQuestion.acceptedAnswers.some(
      (ans) => normalizeAnswer(ans) === normalizedUser
    );

    if (exactMatch) {
      setScore((s) => s + 1);
      setFeedback({
        isCorrect: true,
        message: currentQuestion.explanation,
      });
      return;
    }

    if (isOnline) {
      setChecking(true);
      try {
        const res = await fetch('/api/questions/evaluate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            grade: currentQuestion.grade,
            subject: currentQuestion.subject,
            questionPrompt: currentQuestion.prompt,
            expectedAnswers: currentQuestion.acceptedAnswers,
            userAnswer: textAnswer.trim(),
            mode: currentQuestion.type === 'voix' ? 'voix' : 'ecrire',
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as { isCorrect: boolean; feedback: string };
          if (data.isCorrect) setScore((s) => s + 1);
          setFeedback({
            isCorrect: data.isCorrect,
            message: `${data.feedback} ${currentQuestion.explanation}`,
          });
          setChecking(false);
          return;
        }
      } catch {
        // Fallback to local comparison below
      } finally {
        setChecking(false);
      }
    }

    const expectedDisplay = currentQuestion.acceptedAnswers[0] || '';
    setFeedback({
      isCorrect: false,
      message: `Réponse attendue : « ${expectedDisplay} ». ${currentQuestion.explanation}`,
    });
  };

  const handleNext = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (currentIndex + 1 < questions.length) {
      setCurrentIndex((i) => i + 1);
      setSelectedQcm(null);
      setSelectedCoche([]);
      setTextAnswer('');
      setShowHint(false);
      setFeedback(null);
    } else {
      const starsEarned = Math.max(1, score * 2);
      setCompleted(true);
      onFinish(score, questions.length, starsEarned);
    }
  };

  const handleRestart = () => {
    setCurrentIndex(0);
    setSelectedQcm(null);
    setSelectedCoche([]);
    setTextAnswer('');
    setShowHint(false);
    setFeedback(null);
    setScore(0);
    setCompleted(false);
  };

  if (completed) {
    const ratio = Math.round((score / questions.length) * 100);
    const starsEarned = Math.max(1, score * 2);
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
          <Award className="h-9 w-9" />
        </div>
        <h2 className="mt-4 text-2xl font-bold text-slate-900">
          Série terminée !
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          {currentQuestion.grade} · {title}
        </p>

        <div className="mt-6 grid grid-cols-3 gap-3 border-y border-slate-100 py-5">
          <div>
            <p className="text-xs text-slate-500">Score</p>
            <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
              {score} / {questions.length}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Réussite</p>
            <p className="mt-1 text-2xl font-bold text-blue-600 tabular-nums">
              {ratio}%
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Étoiles</p>
            <p className="mt-1 text-2xl font-bold text-amber-600 tabular-nums">
              +{starsEarned}
            </p>
          </div>
        </div>

        <p className="mt-5 text-sm text-slate-700">
          {ratio >= 80
            ? 'Excellent travail ! Tu maîtrises vraiment bien ce chapitre.'
            : ratio >= 50
              ? 'Bien joué ! Encore un petit effort et ce sera parfait.'
              : 'Bon entraînement ! Relis les explications et réessaie pour progresser.'}
        </p>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={handleRestart}
            className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            <RotateCcw className="h-4 w-4" />
            Refaire la série
          </button>
          <button
            type="button"
            onClick={onExit}
            className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Autre exercice
          </button>
        </div>
      </div>
    );
  }

  const progressPct = ((currentIndex + (feedback ? 1 : 0)) / questions.length) * 100;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {/* Compact Session Progress Header */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-slate-500">
              {currentQuestion.grade} · {currentQuestion.subject} ·{' '}
              {QUESTION_TYPE_LABELS[currentQuestion.type]} ·{' '}
              {source === 'ai' ? 'Série IA' : 'Intégrée'}
            </p>
            <h2 className="truncate text-base font-bold text-slate-900">
              {currentQuestion.topic || title}
            </h2>
          </div>
          <div className="shrink-0 text-right">
            <p className="text-sm font-bold text-slate-900 tabular-nums">
              {currentIndex + 1} / {questions.length}
            </p>
            <button
              type="button"
              onClick={onExit}
              className="text-xs font-medium text-slate-500 underline hover:text-slate-800"
            >
              Quitter
            </button>
          </div>
        </div>
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full bg-blue-600 transition-transform duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Question Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-lg font-semibold leading-snug text-slate-900 sm:text-xl">
            {currentQuestion.prompt}
          </h3>
          <button
            type="button"
            onClick={speakQuestion}
            title="Écouter la question"
            aria-label="Écouter la question à voix haute"
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 active:scale-95"
          >
            <Volume2 className="h-5 w-5" />
          </button>
        </div>

        {/* Mode: QCM (Single Choice) */}
        {currentQuestion.type === 'qcm' && (
          <div className="mt-5 space-y-2.5">
            {currentQuestion.options.map((opt, idx) => {
              const isSelected = selectedQcm === idx;
              const isCorrectOption = idx === currentQuestion.correctIndex;
              let cardStyle =
                'border-slate-200 bg-white text-slate-900 hover:border-blue-400';

              if (feedback) {
                if (isCorrectOption) {
                  cardStyle = 'border-emerald-600 bg-emerald-50 text-emerald-950';
                } else if (isSelected && !feedback.isCorrect) {
                  cardStyle = 'border-red-500 bg-red-50 text-red-950';
                } else {
                  cardStyle = 'border-slate-200 bg-slate-50 text-slate-500';
                }
              } else if (isSelected) {
                cardStyle = 'border-blue-600 bg-blue-50 text-blue-950';
              }

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={Boolean(feedback)}
                  onClick={() => setSelectedQcm(idx)}
                  className={`flex min-h-[52px] w-full items-center gap-3.5 rounded-xl border px-4 py-3 text-left text-base font-medium transition-colors active:scale-[0.99] ${cardStyle}`}
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                      isSelected
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {String.fromCharCode(65 + idx)}
                  </span>
                  <span className="flex-1">{opt}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Mode: Cases à cocher (Multiple Choice) */}
        {currentQuestion.type === 'coche' && (
          <div className="mt-5 space-y-2.5">
            <p className="text-xs font-medium text-slate-500">
              Coche toutes les bonnes réponses :
            </p>
            {currentQuestion.options.map((opt, idx) => {
              const isChecked = selectedCoche.includes(idx);
              const isCorrectOption = currentQuestion.correctIndices.includes(idx);

              let cardStyle =
                'border-slate-200 bg-white text-slate-900 hover:border-blue-400';
              if (feedback) {
                if (isCorrectOption) {
                  cardStyle = 'border-emerald-600 bg-emerald-50 text-emerald-950';
                } else if (isChecked && !isCorrectOption) {
                  cardStyle = 'border-red-500 bg-red-50 text-red-950';
                } else {
                  cardStyle = 'border-slate-200 bg-slate-50 text-slate-500';
                }
              } else if (isChecked) {
                cardStyle = 'border-blue-600 bg-blue-50 text-blue-950';
              }

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={Boolean(feedback)}
                  onClick={() => toggleCheckboxOption(idx)}
                  className={`flex min-h-[52px] w-full items-center gap-3.5 rounded-xl border px-4 py-3 text-left text-base font-medium transition-colors active:scale-[0.99] ${cardStyle}`}
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${
                      isChecked
                        ? 'border-blue-600 bg-blue-600 text-white'
                        : 'border-slate-300 bg-white'
                    }`}
                  >
                    {isChecked && <Check className="h-4 w-4" />}
                  </span>
                  <span className="flex-1">{opt}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Mode: Écrire */}
        {currentQuestion.type === 'ecrire' && (
          <div className="mt-5">
            <label
              htmlFor="written-answer-input"
              className="mb-1.5 block text-xs font-medium text-slate-600"
            >
              Écris ta réponse :
            </label>
            <input
              id="written-answer-input"
              type="text"
              value={textAnswer}
              onChange={(e) => setTextAnswer(e.target.value)}
              disabled={Boolean(feedback) || checking}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && canSubmit()) {
                  void handleValidate();
                }
              }}
              placeholder="Tape ta réponse ici..."
              className="w-full min-h-[52px] rounded-xl border border-slate-300 bg-white px-4 py-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>
        )}

        {/* Mode: Répondre à la voix */}
        {currentQuestion.type === 'voix' && (
          <div className="mt-5">
            <VoiceRecorderInput
              value={textAnswer}
              onChange={setTextAnswer}
              subject={currentQuestion.subject}
              disabled={Boolean(feedback) || checking}
              isOnline={isOnline}
            />
          </div>
        )}

        {/* Hint & Validate Actions */}
        {!feedback && (
          <div className="mt-6 space-y-3">
            {showHint && currentQuestion.hint && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-950">
                <span className="font-semibold">Indice : </span>
                {currentQuestion.hint}
              </div>
            )}

            <div className="flex items-center gap-3">
              {currentQuestion.hint && !showHint && (
                <button
                  type="button"
                  onClick={() => setShowHint(true)}
                  className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <HelpCircle className="h-4 w-4" />
                  Indice
                </button>
              )}

              <button
                type="button"
                disabled={!canSubmit()}
                onClick={() => void handleValidate()}
                className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400"
              >
                {checking ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Vérification…
                  </>
                ) : (
                  'Valider ma réponse'
                )}
              </button>
            </div>
          </div>
        )}

        {/* Instant Pedagogical Feedback */}
        {feedback && (
          <div className="mt-6 space-y-4">
            <div
              className={`rounded-xl border p-4 ${
                feedback.isCorrect
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                  : 'border-red-200 bg-red-50 text-red-950'
              }`}
            >
              <div className="flex items-center gap-2 font-bold">
                {feedback.isCorrect ? (
                  <>
                    <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                    <span>Bravo, bonne réponse !</span>
                  </>
                ) : (
                  <>
                    <XCircle className="h-5 w-5 text-red-600 shrink-0" />
                    <span>Pas tout à fait !</span>
                  </>
                )}
              </div>
              <p className="mt-1.5 text-sm leading-relaxed">{feedback.message}</p>
            </div>

            <button
              type="button"
              onClick={handleNext}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800"
            >
              <span>
                {currentIndex + 1 < questions.length
                  ? 'Question suivante'
                  : 'Voir mon bilan'}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
