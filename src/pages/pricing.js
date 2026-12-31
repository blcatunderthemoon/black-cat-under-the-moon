import Head from 'next/head';
import s from '../styles/Pricing.module.css';

export default function PricingPage() {
  return (
    <main className={s.page}>
      <Head>
        <title>收費同保障 · Black Cat Under The Moon</title>
        <meta name="description" content="Before Sight 月下配對而家頭兩輪免費。之後單次 HK$38，唔會自動續費。睇清楚幾時收費、幾時扣額同退款保障。"/>
      </Head>
      <header>
        <a href="/">返回主頁</a>
      </header>
      <div className={s.brand}>
        <img src="/BlackCatPixLogo.png" alt="" width="72" height="72"/>
        <p>Black Cat Under The Moon</p>
        <h1>收費同保障</h1>
      </div>

      <section>
        <h2>而家使唔使俾錢？</h2>
        <p>填問卷、睇邀請，而家都免費。頭兩輪完整試行都唔使綁卡，亦唔會突然轉收費。</p>
        <p>之後如果開第三輪，要兩個人都話想認識對方，先會問未有額度嗰邊使唔使買票。單次 HK$38，唔會自動續費。</p>
      </section>

      <section>
        <h2>之後計劃點樣買</h2>
        <div className={s.tableWrap}>
          <table>
            <thead>
              <tr><th>選項</th><th>今日實付</th><th>說明</th></tr>
            </thead>
            <tbody>
              <tr><td>試一次</td><td>HK$38</td><td>一個額度。第一次買套票嘅優惠仍然有效。</td></tr>
              <tr><td>分兩次用</td><td>首購 HK$61.20<br/>其後 HK$68</td><td>每次 HK$30.60 或 HK$34。第二次要自己再開，冇優先排名。</td></tr>
            </tbody>
          </table>
        </div>
        <p>價錢包括雙向篩選、七日一對一交流、每日默契題、雙人話題同支援。我哋唔保證一定見面或者換相。</p>
      </section>

      <section>
        <h2>幾時先會用一次？</h2>
        <div className={s.tableWrap}>
          <table>
            <thead>
              <tr><th>情況</th><th>會唔會扣額</th></tr>
            </thead>
            <tbody>
              <tr><td>兩個人都傳過最少一句文字，就算只係互講 Hi</td><td>會用一次</td></tr>
              <tr><td>得你有覆，對方冇出聲</td><td>唔扣你額度</td></tr>
              <tr><td>你有配合，但對方冇覆</td><td>唔計你拒絕，保障仍然有效</td></tr>
              <tr><td>每日題、系統訊息、已讀</td><td>唔當文字，唔扣額</td></tr>
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2>拒絕同退款</h2>
        <ul>
          <li>第一次未買票、免費拒絕，唔會計入之後買票嘅拒絕次數。</li>
          <li>已啟用額度之後，第一次自己拒絕有效邀請，一般等候退款保障就會完。</li>
          <li>頭三次保留額度，第四次該額度失效。收到提醒之後無故逾期，覆核後都可能計一次。</li>
          <li>啟用滿 30 日仍然未開始雙向交流，可以申請退款或者繼續等。</li>
        </ul>
      </section>

      <section>
        <h2>常見問題</h2>
        <details>
          <summary>填問卷使唔使先付款？</summary>
          <p>唔使。填表同睇邀請都免費，唔會因為你交表就收費。</p>
        </details>
        <details>
          <summary>一方接受，會唔會即刻叫我付款？</summary>
          <p>唔會。要兩個人都確認想認識，先至處理額度。單方面接受唔會顯示收款碼，亦唔會話俾對方知你有冇付款。</p>
        </details>
        <details>
          <summary>而家可唔可以買票？</summary>
          <p>未得。而家仍然係免費試行，網站未開放 Before Sight 收款。</p>
        </details>
        <details>
          <summary>同 Moonlight Passport 係咪同一樣嘢？</summary>
          <p>唔係。Passport 係另一套會員方案。月下配對之後如果收費，會用獨立額度，唔會自動變成 Passport。</p>
        </details>
      </section>

      <p className={s.legal}>
        正式規則以 <a href="/tos.html">使用條款</a>、<a href="/refund.html">退款政策</a> 同 <a href="/privacy.html">私隱政策</a> 為準。
      </p>
      <footer>Black Cat Under The Moon</footer>
    </main>
  );
}
