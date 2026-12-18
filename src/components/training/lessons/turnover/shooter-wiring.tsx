import { useState, type JSX } from 'react';
import { BLUE, DIM, GREEN, ORANGE, Text } from '../../figure/art';
import { Check } from '../../simulator/Bench';
import { Choice, Frame, Say } from '../Frame';
import s from '../lessons.module.css';

/** The shooter is built once. Hand it the answer and it's stuck with that; hand it the question and it can ask again. */
export function AnswerOrQuestion(): JSX.Element {
  const [give, setGive] = useState<'answer' | 'question'>('answer');
  const [locked, setLocked] = useState(false);
  const thinks = give === 'question' && locked;
  const ok = thinks === locked;
  return (
    <Frame>
      <Choice<'answer' | 'question'> label="What you give the shooter" options={[['answer', 'Give it the answer'], ['question', 'Give it the question']]} value={give} set={setGive} />
      <svg viewBox="0 0 330 138" className={s.art} role="img" aria-label="The container knows if the turret is locked. The shooter was built when the robot turned on. Given the answer, it only ever knows what was true then. Given a question to ask, it always knows.">
        <rect x="6" y="24" width="128" height="70" rx="8" fill="#26282c" stroke={BLUE} strokeWidth="2.5" />
        <Text x={70} y={14} text="container" middle />
        <Text x={70} y={54} text="staticShooter" middle />
        <Text x={70} y={76} text={String(locked)} middle bold color="#fff" />
        <rect x="196" y="24" width="128" height="70" rx="8" fill="#26282c" stroke={ok ? GREEN : ORANGE} strokeWidth="2.5" />
        <Text x={260} y={14} text="shooter" middle />
        <Text x={260} y={54} text="turret locked?" middle />
        <Text x={260} y={76} text={String(thinks)} middle bold color={ok ? '#9be3c0' : '#ffb59a'} />
        {give === 'question' ? <path d="M192 50H140m8 -6l-8 6l8 6M138 70H190m-8 -6l8 6l-8 6" fill="none" stroke={GREEN} strokeWidth="3" /> : <path d="M138 60H190" stroke={DIM} strokeWidth="2.5" strokeDasharray="4 6" />}
        <Text x={165} y={122} text={give === 'question' ? 'asks every loop' : 'copied once, when the robot turned on'} middle />
      </svg>
      <div className={s.controls}>
        <Check label="Operator locks the turret" on={locked} set={setLocked} />
      </div>
      <Say>{give === 'answer' ? (ok ? 'The shooter got a copy of false. Now lock the turret.' : 'The shooter still has its old copy. It keeps trying to turn a locked turret!') : 'The shooter got a little function. It asks again whenever it needs to know.'}</Say>
    </Frame>
  );
}
