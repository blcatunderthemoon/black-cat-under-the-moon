import {useState} from 'react';
import s from '../styles/Eros.module.css';

const CHOICES = [
  {id:'dinner', label:'陪我食飯'},
  {id:'quiet', label:'畀我靜吓'},
];

const REPLIES = {
  dinner: '陪你食碗麵，慢慢傾今日。',
  quiet: '今晚先靜吓，聽日得閒再搵我。',
};

export default function MoonSample() {
  const [pick, setPick] = useState('');
  return (
    <section className={s.sample} aria-labelledby="sample-q">
      <h2 id="sample-q">示例題 · 放工好攰，你想對方陪食飯，定畀你靜吓？</h2>
      {!pick && <p className={s.sampleNote}>揀一個答案。</p>}
      <div className={s.sampleChoices}>
        {CHOICES.map((choice) => (
          <button
            key={choice.id}
            type="button"
            aria-pressed={pick === choice.id}
            onClick={() => setPick(choice.id)}
          >
            {choice.label}
          </button>
        ))}
      </div>
      {pick ? (
        <div className={s.sampleResult} role="status">
          <p>{REPLIES[pick]}</p>
        </div>
      ) : null}
    </section>
  );
}
