import React, { useCallback, useMemo, useState } from 'react';
import { Award, CheckCircle2, RotateCcw, Sparkles, Star, Trophy, XCircle } from 'lucide-react';
import { getBest, submitBest } from '../utils/storage.js';
import { toFa } from '../utils/format.js';
import { sounds } from '../engine/audio.js';
import { StarRating } from './ui.jsx';

/**
 * آزمون کوتاه مشترک بازی‌های تازه: چند پرسش چهارگزینه‌ای با بازخورد، امتیاز و رکورد.
 * questions: [{ id, q, options: [..], answer: index, explain }]
 */
export default function MiniQuiz({ gameId, mode = 'default', questions, title = 'آزمون کوتاه', onExit }) {
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState(null);
  const [score, setScore] = useState(0);
  const [firstTry, setFirstTry] = useState(0);
  const [done, setDone] = useState(false);
  const [best, setBest] = useState(() => getBest(gameId, mode));
  const [isRecord, setIsRecord] = useState(false);
  const [round, setRound] = useState(0);

  const total = questions.length;
  const q = questions[Math.min(idx, total - 1)];
  const maxScore = total * 10;
  const stars = useMemo(() => {
    const ratio = score / Math.max(1, maxScore);
    return ratio >= 0.85 ? 3 : ratio >= 0.55 ? 2 : 1;
  }, [score, maxScore]);

  const reset = useCallback(() => {
    setIdx(0);
    setPicked(null);
    setScore(0);
    setFirstTry(0);
    setDone(false);
    setIsRecord(false);
    setRound((r) => r + 1);
  }, []);

  const choose = useCallback(
    (i) => {
      if (picked !== null) return;
      setPicked(i);
      const right = i === q.answer;
      if (right) {
        sounds.correct();
        setScore((s) => s + 10);
        setFirstTry((f) => f + 1);
      } else {
        sounds.wrong();
      }
    },
    [picked, q]
  );

  const next = useCallback(() => {
    if (picked === null) return;
    sounds.click();
    if (idx + 1 >= total) {
      const res = submitBest(gameId, mode, score);
      setBest(res.best);
      setIsRecord(res.isRecord && score > 0);
      setDone(true);
      sounds.stageClear();
      return;
    }
    setIdx((n) => n + 1);
    setPicked(null);
  }, [picked, idx, total, gameId, mode, score]);

  if (done) {
    return (
      <div className="mini-quiz mini-quiz--done">
        <div className="mini-quiz__head">
          <span className="mini-quiz__kicker"><Trophy size={13} /> پایان {title}</span>
          {isRecord && <span className="record-badge"><Award size={13} /> رکورد تازه!</span>}
        </div>
        <StarRating value={stars} size={34} />
        <div className="mini-quiz__result">
          <strong>{toFa(score)}</strong>
          <span>از {toFa(maxScore)} امتیاز • {toFa(firstTry)} پاسخ درست</span>
        </div>
        <div className="mini-quiz__best">
          <span><Trophy size={12} /> بهترین رکورد: <b>{toFa(best)}</b></span>
        </div>
        <div className="mini-quiz__actions">
          <button type="button" className="btn btn-primary btn-sm" onClick={reset}>
            <RotateCcw size={14} />
            آزمون دوباره
          </button>
          {onExit && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={onExit}>
              بازگشت
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="mini-quiz" key={round}>
      <div className="mini-quiz__head">
        <span className="mini-quiz__kicker"><Sparkles size={13} /> {title}</span>
        <span className="mini-quiz__progress">{toFa(idx + 1)} از {toFa(total)}</span>
      </div>
      <p className="mini-quiz__q">{q.q}</p>
      <div className="mini-quiz__options" role="group" aria-label="گزینه‌ها">
        {q.options.map((opt, i) => {
          const state =
            picked === null
              ? ''
              : i === q.answer
                ? 'is-right'
                : i === picked
                  ? 'is-wrong'
                  : 'is-dim';
          return (
            <button
              key={opt}
              type="button"
              className={`mini-quiz__opt ${state}`}
              onClick={() => choose(i)}
              disabled={picked !== null}
            >
              <span className="mini-quiz__letter">{['الف', 'ب', 'پ', 'ت', 'ث', 'ج'][i] || toFa(i + 1)}</span>
              <span>{opt}</span>
              {state === 'is-right' && <CheckCircle2 size={16} />}
              {state === 'is-wrong' && <XCircle size={16} />}
            </button>
          );
        })}
      </div>
      {picked !== null && (
        <div className={`mini-quiz__feedback ${picked === q.answer ? 'is-right' : 'is-wrong'}`} role="status">
          <strong>{picked === q.answer ? 'درست! +۱۰ امتیاز' : 'پاسخ درست مشخص شد.'}</strong>
          <p>{q.explain}</p>
          <button type="button" className="btn btn-primary btn-sm mini-quiz__next" onClick={next}>
            {idx + 1 >= total ? 'دیدن نتیجه' : 'پرسش بعدی'}
            <Star size={13} />
          </button>
        </div>
      )}
    </div>
  );
}
