import clsx from 'clsx';
import { useState, type JSX, type ReactNode } from 'react';
import { trackInIde } from './ide/lessonBridge';
import styles from './training.module.css';

export type QuizQuestion = {
  question: ReactNode;
  options: ReactNode[];
  /** Index into options. */
  answer: number;
  /** Shown after answering: why the right answer is right. */
  explanation?: ReactNode;
};

function Question({ q, index }: { q: QuizQuestion; index: number }): JSX.Element {
  const [picked, setPicked] = useState<number | null>(null);
  const answered = picked !== null;
  return (
    <fieldset className={styles.question}>
      <legend>
        {index + 1}. {q.question}
      </legend>
      {q.options.map((opt, i) => (
        <button
          key={i}
          type="button"
          disabled={answered}
          onClick={(e) => {
            setPicked(i);
            const legend = e.currentTarget.closest('fieldset')?.querySelector('legend')?.textContent ?? '';
            trackInIde('quiz', { question: index + 1, text: legend.trim().slice(0, 200), picked: i, answer: q.answer, correct: i === q.answer, choice: e.currentTarget.textContent?.trim().slice(0, 200) });
          }}
          className={clsx(
            styles.option,
            answered && i === q.answer && styles.correct,
            answered && i === picked && i !== q.answer && styles.wrong,
          )}>
          {opt}
        </button>
      ))}
      {answered && (
        <div className={styles.feedback}>
          <strong>{picked === q.answer ? '✅ Correct!' : '❌ Not quite.'}</strong> {q.explanation}
          {picked !== q.answer && (
            <button type="button" className={styles.retry} onClick={() => setPicked(null)}>
              Try again
            </button>
          )}
        </div>
      )}
    </fieldset>
  );
}

/** Self-check questions. Answers stay in the browser; nothing is graded or saved. */
export default function Quiz({ questions }: { questions: QuizQuestion[] }): JSX.Element {
  return (
    <div className={styles.quiz}>
      {questions.map((q, i) => (
        <Question key={i} q={q} index={i} />
      ))}
    </div>
  );
}
