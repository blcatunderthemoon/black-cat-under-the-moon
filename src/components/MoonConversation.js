import {useState} from 'react';
import {compare} from '../lib/moon-conversation';
import s from '../styles/Eros.module.css';

function Question({ideas,context,insert,occupied}){
  const [index,choose]=useState(0);
  const question=ideas[index%ideas.length];
  return <div className={s.idea}>
    {context && <p>{context[index%ideas.length]}</p>}
    <strong aria-live="polite">{question}</strong>
    <div>
      <button type="button" disabled={occupied} onClick={()=>insert(question)}>放入輸入框</button>
      <button type="button" className={s.leave} onClick={()=>choose((index+1)%ideas.length)}>換一條 · {index%ideas.length+1}/{ideas.length}</button>
    </div>
  </div>;
}

export default function MoonConversation({card,test,insert,occupied,patch,busy,report}){
  const [focus,select]=useState('');
  const selected=card.rows.find(row=>row.key===focus);
  const groups=[['一樣嘅選擇',true],['各自嘅喜好',false]];
  return <div className={s.topic+' ph-no-capture'}>
    {report ? <>
      {test && <small>示例問卷</small>}
      {card.full ? <>
        <p>呢啲係你哋填問卷嗰刻嘅選擇。揀一項，問吓背後嘅故事。</p>
        {groups.map(([title,shared])=>{
          const rows=card.rows.filter(row=>row.shared===shared);
          return rows.length>0 && <section key={title} className={s.traits}>
            <h3>{title}</h3>
            {rows.map(row=><div key={row.key}>
              <button type="button" aria-expanded={selected===row} onClick={()=>select(selected===row?'':row.key)}>
                <span>{row.label}<small>{selected===row?'收起 ↑':'問多句 ↓'}</small></span>
                {shared?<strong>我哋都揀咗「{row.mine}」</strong>:<span className={s.pairValues}>
                  <strong><small>你</small>{row.mine}</strong>
                  <strong><small>對方</small>{row.theirs}</strong>
                </span>}
              </button>
              {selected===row && <Question ideas={compare(row.key,row.mine,row.theirs).ideas} insert={insert} occupied={occupied}/>}
            </div>)}
          </section>;
        })}
        {!card.rows.length&&<p>暫時冇雙方都填過嘅生活選項，可以由今日話題開始。</p>}
      </>:<>
        <p>雙方都願意，先會並排顯示以下生活選擇。只限今次配對，唔分享都可以照常傾偈。</p>
        <dl className={s.preview}>{card.preview.map(({label,mine})=><div key={label}><dt>{label}</dt><dd>{mine}</dd></div>)}</dl>
        {card.sharing?<p>你已同意分享，等對方都願意先會互相顯示。</p>:
          card.preview.length>0 && <button type="button" disabled={busy} onClick={()=>patch('compare',{text:'yes'})}>同意分享以上選擇</button>}
      </>}
      {card.sharing && <button type="button" className={s.leave} disabled={busy}
        onClick={()=>patch('compare',{text:'no'})}>停止分享，收起雙方對照</button>}
    </> : <>
      <strong>第 {card.day} 日 · {card.theme}</strong>
      <Question context={card.context} key={card.day+'-'+card.full} ideas={card.prompts} insert={insert} occupied={occupied}/>
    </>}
    {occupied && <small>先處理輸入框入面嘅文字，就可以放入新問題。</small>}
  </div>;
}
