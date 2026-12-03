'use client';

import { CheckCircle2, GraduationCap, RotateCcw, X, XCircle } from 'lucide-react';
import { useState } from 'react';
import type { ChatSettings } from '../types';

export interface QuizQuestion {
  question: string;
  options: string[];
  answer: number;
  explanation: string;
  source: string;
}

interface QuizModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: ChatSettings;
  /** undefined = all documents, [] = none ticked, string[] = those documents. */
  scope: string[] | undefined | null;
  scopeLabel: string;
}

type Phase = 'idle' | 'loading' | 'quiz' | 'done' | 'error';

// Mounted with a key that changes on open (see page.tsx), so state starts fresh each time.
export default function QuizModal({ isOpen, onClose, settings, scope, scopeLabel }: QuizModalProps) {
  const [phase, setPhase] = useState<Phase>('idle');
  const [topic, setTopic] = useState('');
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [current, setCurrent] = useState(0);
  const [picked, setPicked] = useState<(number | null)[]>([]);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const start = async () => {
    if (scope === null) return;
    setPhase('loading');
    setError(null);
    try {
      const res = await fetch('/api/backend/quiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          document_ids: scope,
          topic: topic.trim() || null,
          num_questions: 5,
          settings,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.detail || 'Could not build a quiz.');
      }
      const data: { questions: QuizQuestion[] } = await res.json();
      setQuestions(data.questions);
      setPicked(new Array(data.questions.length).fill(null));
      setCurrent(0);
      setPhase('quiz');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not build a quiz.');
      setPhase('error');
    }
  };

  const choose = (i: number) => {
    if (picked[current] !== null) return;
    const next = [...picked];
    next[current] = i;
    setPicked(next);
  };

  const advance = () => {
    if (current + 1 < questions.length) setCurrent(current + 1);
    else setPhase('done');
  };

  const score = picked.filter((p, i) => p === questions[i]?.answer).length;
  const q = questions[current];
  const answered = q ? picked[current] !== null : false;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-xl max-h-[90vh] overflow-hidden flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <GraduationCap className="w-5 h-5 text-columbia-600" />
            <h2 className="text-lg font-semibold text-slate-800">Quiz me</h2>
          </div>
          <button onClick={onClose} className="p-1 hover:bg-slate-100 rounded-lg" title="Close">
            <X className="w-5 h-5 text-slate-500" />
          </button>
        </div>

        <div className="px-6 py-5 overflow-y-auto">
          {phase === 'idle' || phase === 'error' ? (
            <div className="space-y-4">
              <p className="text-sm text-slate-600">
                Five multiple-choice questions written from {scopeLabel}. Each one shows which
                file it came from, so you can go back and reread.
              </p>
              <label className="block text-sm">
                <span className="text-slate-700 font-medium">Focus (optional)</span>
                <input
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="e.g. Session 5, grading, transformers"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-columbia-500"
                />
              </label>
              {error && <p className="text-sm text-red-600">{error}</p>}
              <button
                onClick={start}
                disabled={scope === null || scope?.length === 0}
                className="w-full rounded-lg bg-columbia-600 text-white py-2.5 text-sm font-medium hover:bg-columbia-700 disabled:opacity-50"
              >
                {scope?.length === 0 ? 'Tick at least one document first' : 'Start quiz'}
              </button>
            </div>
          ) : phase === 'loading' ? (
            <div className="py-10 text-center text-sm text-slate-500">
              Reading your documents and writing questions…
            </div>
          ) : phase === 'quiz' && q ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>
                  Question {current + 1} of {questions.length}
                </span>
                <span>Score so far: {score}</span>
              </div>
              <p className="text-base font-medium text-slate-800">{q.question}</p>
              <div className="space-y-2">
                {q.options.map((opt, i) => {
                  const isPick = picked[current] === i;
                  const isRight = q.answer === i;
                  let cls = 'border-slate-200 hover:border-columbia-400 hover:bg-columbia-50';
                  if (answered && isRight) cls = 'border-green-500 bg-green-50';
                  else if (answered && isPick) cls = 'border-red-400 bg-red-50';
                  else if (answered) cls = 'border-slate-200 opacity-70';
                  return (
                    <button
                      key={i}
                      onClick={() => choose(i)}
                      disabled={answered}
                      className={`w-full text-left rounded-lg border px-4 py-2.5 text-sm text-slate-800 transition-colors ${cls}`}
                    >
                      <span className="font-semibold mr-2">{String.fromCharCode(65 + i)}.</span>
                      {opt}
                    </button>
                  );
                })}
              </div>
              {answered && (
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-sm space-y-1">
                  <div className="flex items-center gap-2 font-medium">
                    {picked[current] === q.answer ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-green-600" /> Correct
                      </>
                    ) : (
                      <>
                        <XCircle className="w-4 h-4 text-red-500" /> Not quite
                      </>
                    )}
                  </div>
                  <p className="text-slate-700">{q.explanation}</p>
                  {q.source && <p className="text-xs text-slate-500">Source: {q.source}</p>}
                  <button
                    onClick={advance}
                    className="mt-2 rounded-lg bg-columbia-600 text-white px-4 py-2 text-sm font-medium hover:bg-columbia-700"
                  >
                    {current + 1 < questions.length ? 'Next question' : 'See my score'}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4 text-center py-4">
              <p className="text-3xl font-semibold text-slate-800">
                {score} / {questions.length}
              </p>
              <p className="text-sm text-slate-600">
                {score === questions.length
                  ? 'Clean sweep. Try a different focus for a harder set.'
                  : 'Reread the sources on the ones you missed, then run it again.'}
              </p>
              <ul className="text-left text-sm space-y-2">
                {questions.map((qq, i) => (
                  <li key={i} className="flex gap-2">
                    {picked[i] === qq.answer ? (
                      <CheckCircle2 className="w-4 h-4 mt-0.5 text-green-600 shrink-0" />
                    ) : (
                      <XCircle className="w-4 h-4 mt-0.5 text-red-500 shrink-0" />
                    )}
                    <span className="text-slate-700">
                      {qq.question}
                      {qq.source && <span className="text-slate-400"> ({qq.source})</span>}
                    </span>
                  </li>
                ))}
              </ul>
              <button
                onClick={start}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50"
              >
                <RotateCcw className="w-4 h-4" /> New quiz
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
