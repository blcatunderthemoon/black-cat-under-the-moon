/**
 * Moonlight Gathering #001 invite email (HTML + text).
 * Used for Gmail drafts and admin batch send.
 */

import { esc } from './email-template.js';
import { getSiteUrl } from './site-seo.js';

export function moonlightInterestSurveyUrl(siteUrl) {
  const base = String(siteUrl || getSiteUrl()).replace(/\/$/, '');
  return `${base}/moonlight-interest001`;
}

export function buildMoonlightInterestEmailSubject() {
  return 'Moonlight Gathering #001｜邀請你參加 · Black Cat Under The Moon';
}

/**
 * @param {{ siteUrl?: string, recipientName?: string }} [opts]
 */
export function buildMoonlightInterestEmailHtml(opts = {}) {
  const siteUrl = String(opts.siteUrl || getSiteUrl()).replace(/\/$/, '');
  const surveyUrl = moonlightInterestSurveyUrl(siteUrl);
  const posterUrl = `${siteUrl}/poster001.jpg`;
  const name = typeof opts.recipientName === 'string' ? opts.recipientName.trim() : '';
  const greeting = name
    ? `你好 <strong style="color:#ffe066;">${esc(name)}</strong>，`
    : '你好，';

  return `
<div style="background:#07060e;padding:24px 16px;font-family:'Noto Sans TC','Microsoft JhengHei',sans-serif;color:#f0ebd8;">
<div style="max-width:600px;margin:0 auto;background:#12111d;border:2px solid #7c5cfc;border-radius:12px;padding:28px 24px;">

  <div style="text-align:center;margin-bottom:22px;">
    <div style="font-size:11px;letter-spacing:0.18em;color:#a89cc8;text-transform:uppercase;margin-bottom:8px;">Black Cat Under The Moon</div>
    <h1 style="margin:0 0 8px;font-size:22px;color:#ffe066;letter-spacing:0.04em;line-height:1.35;">Moonlight Gathering #001</h1>
    <div style="font-size:13px;color:#a89cc8;line-height:1.7;">一班 Pure · 認真傾偈 · 輕鬆識人</div>
  </div>

  <div style="text-align:center;margin:0 0 20px;">
    <a href="${esc(surveyUrl)}" style="display:inline-block;text-decoration:none;">
      <img
        src="${esc(posterUrl)}"
        alt="Moonlight Gathering #001 活動海報"
        width="520"
        style="max-width:100%;height:auto;border-radius:10px;border:1px solid rgba(124,92,252,.35);display:block;margin:0 auto;"
      />
    </a>
  </div>

  <div style="border-top:1px solid rgba(124,92,252,.25);margin-bottom:20px;"></div>

  <div style="font-size:14px;line-height:1.9;color:#e8e0d0;margin-bottom:18px;">
    ${greeting}<br>
    Black Cat 一直都希望，唔止係一個配對網站，而係一個可以真正認識新朋友、建立連結嘅地方。
  </div>

  <div style="font-size:14px;line-height:1.9;color:#e8e0d0;margin-bottom:18px;">
    第一場 Moonlight Gathering 定喺
    <strong style="color:#ffe066;">2026年9月19日（六）下午 2:00–5:00</strong>：
    透過遊戲、故事分享同輕鬆聊天自然認識彼此——唔係傳統 Speed Dating。
  </div>

  <div style="background:rgba(0,0,0,.28);border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:16px 18px;margin-bottom:20px;">
    <div style="font-size:12px;font-weight:700;letter-spacing:0.08em;color:#bd93f9;margin-bottom:12px;">活動速覽</div>
    <table width="100%" cellpadding="0" cellspacing="0" border="0" style="font-size:13px;line-height:1.75;color:#f0ebd8;">
      <tr>
        <td style="padding:4px 0;color:#8880a8;width:38%;vertical-align:top;">日期</td>
        <td style="padding:4px 0;font-weight:700;color:#00e5ff;">2026年9月19日（六）</td>
      </tr>
      <tr>
        <td style="padding:4px 0;color:#8880a8;vertical-align:top;">時間</td>
        <td style="padding:4px 0;font-weight:700;">下午 2:00–5:00</td>
      </tr>
      <tr>
        <td style="padding:4px 0;color:#8880a8;vertical-align:top;">地點</td>
        <td style="padding:4px 0;font-weight:700;">觀塘（初定）</td>
      </tr>
      <tr>
        <td style="padding:4px 0;color:#8880a8;vertical-align:top;">對象 Label</td>
        <td style="padding:4px 0;font-weight:700;color:#00e5ff;">Pure</td>
      </tr>
      <tr>
        <td style="padding:4px 0;color:#8880a8;vertical-align:top;">年齡範圍</td>
        <td style="padding:4px 0;font-weight:700;">23–34 歲</td>
      </tr>
      <tr>
        <td style="padding:4px 0;color:#8880a8;vertical-align:top;">人數</td>
        <td style="padding:4px 0;font-weight:700;">上限 12 人</td>
      </tr>
      <tr>
        <td style="padding:4px 0;color:#8880a8;vertical-align:top;">費用</td>
        <td style="padding:4px 0;font-weight:700;color:#ffe066;">HK$300／人（包飲品同零食）</td>
      </tr>
      <tr>
        <td style="padding:4px 0;color:#8880a8;vertical-align:top;">環節</td>
        <td style="padding:4px 0;">尋貓 Bingo · Topic Card · Moonlight Mail</td>
      </tr>
    </table>
  </div>

  <div style="font-size:14px;line-height:1.9;color:#e8e0d0;margin-bottom:22px;">
    如果有興趣出席，可以填以下參加表，我哋會加你入 TG group。海報亦已附件，方便轉傳。
  </div>

  <div style="text-align:center;margin:8px 0 24px;">
    <a href="${esc(surveyUrl)}"
       style="display:inline-block;padding:14px 28px;background:linear-gradient(135deg,#7c5cfc,#ff6b9d);color:#ffffff;text-decoration:none;border-radius:10px;font-size:15px;font-weight:700;letter-spacing:0.04em;">
      填寫參加表
    </a>
    <div style="margin-top:12px;font-size:12px;color:#6b5fa5;word-break:break-all;line-height:1.6;">
      ${esc(surveyUrl)}
    </div>
  </div>

  <div style="border-top:1px solid rgba(124,92,252,.2);margin-bottom:16px;"></div>

  <div style="text-align:center;font-size:11px;color:#46435a;line-height:1.9;">
    <div>Black Cat Under The Moon · blcatunderthemoon@gmail.com</div>
    <div>名額有限，歡迎直接回覆同我哋講。</div>
  </div>

</div>
</div>`.trim();
}

/**
 * @param {{ siteUrl?: string, recipientName?: string }} [opts]
 */
export function buildMoonlightInterestEmailText(opts = {}) {
  const surveyUrl = moonlightInterestSurveyUrl(opts.siteUrl);
  const name = typeof opts.recipientName === 'string' ? opts.recipientName.trim() : '';
  const greeting = name ? `你好 ${name}，` : '你好，';

  return [
    'Moonlight Gathering #001｜邀請你參加',
    'Black Cat Under The Moon',
    '',
    greeting,
    'Black Cat 一直都希望，唔止係一個配對網站，而係一個可以真正認識新朋友、建立連結嘅地方。',
    '',
    '第一場 Moonlight Gathering：2026年9月19日（六）下午 2:00–5:00',
    '地點：觀塘（初定）｜上限 12 人',
    '對象：Pure｜年齡：23–34 歲',
    '費用：HK$300／人（包飲品同零食）',
    '尋貓 Bingo、Topic Card 小組聊天、Moonlight Mail。',
    '',
    '如果有興趣出席，可以填以下參加表，我哋會加你入 TG group。',
    '',
    `參加表連結：${surveyUrl}`,
    '',
    'Black Cat Under The Moon · blcatunderthemoon@gmail.com',
  ].join('\n');
}

export function buildMoonlightApplicationAckSubject() {
  return 'Moonlight Gathering #001｜已收到你嘅參加申請 · Black Cat Under The Moon';
}

/**
 * Application-received acknowledgment (after participation form submit).
 * @param {{ recipientName?: string }} [opts]
 */
export function buildMoonlightApplicationAckHtml(opts = {}) {
  const name = typeof opts.recipientName === 'string' ? opts.recipientName.trim() : '';
  const greeting = name
    ? `你好 <strong style="color:#ffe066;">${esc(name)}</strong>，`
    : '你好，';

  return `
<div style="background:#07060e;padding:24px 16px;font-family:'Noto Sans TC','Microsoft JhengHei',sans-serif;color:#f0ebd8;">
<div style="max-width:600px;margin:0 auto;background:#12111d;border:2px solid #7c5cfc;border-radius:12px;padding:28px 24px;">

  <div style="text-align:center;margin-bottom:22px;">
    <div style="font-size:11px;letter-spacing:0.18em;color:#a89cc8;text-transform:uppercase;margin-bottom:8px;">Black Cat Under The Moon</div>
    <h1 style="margin:0 0 8px;font-size:22px;color:#ffe066;letter-spacing:0.04em;line-height:1.35;">Moonlight Gathering #001</h1>
    <div style="font-size:13px;color:#a89cc8;line-height:1.7;">已收到你嘅參加申請</div>
  </div>

  <div style="border-top:1px solid rgba(124,92,252,.25);margin-bottom:20px;"></div>

  <div style="font-size:14px;line-height:1.9;color:#e8e0d0;margin-bottom:18px;">
    ${greeting}<br>
    多謝你提交參加申請，我哋已經收到喇。
  </div>

  <div style="font-size:14px;line-height:1.9;color:#e8e0d0;margin-bottom:18px;">
    聚會日期係
    <strong style="color:#ffe066;">2026年9月19日（六）下午 2:00–5:00</strong>，
    名額有限（約 12 人），會以<strong style="color:#f0ebd8;">先到先得</strong>安排。
  </div>

  <div style="background:rgba(0,0,0,.28);border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:16px 18px;margin-bottom:20px;font-size:14px;line-height:1.9;color:#e8e0d0;">
    當報名人數達一定數量、可以成團時，我哋會再用電郵／Telegram 聯絡你，並邀請你加入
    <strong style="color:#00e5ff;">TG group</strong>。
  </div>

  <div style="font-size:14px;line-height:1.9;color:#e8e0d0;margin-bottom:22px;">
    如有疑問，歡迎直接回覆呢封電郵。謝謝你願意一齊嚟月下認識新朋友。
  </div>

  <div style="border-top:1px solid rgba(124,92,252,.2);margin-bottom:16px;"></div>

  <div style="text-align:center;font-size:11px;color:#46435a;line-height:1.9;">
    <div>Black Cat Under The Moon · blcatunderthemoon@gmail.com</div>
  </div>

</div>
</div>`.trim();
}

/**
 * @param {{ recipientName?: string }} [opts]
 */
export function buildMoonlightApplicationAckText(opts = {}) {
  const name = typeof opts.recipientName === 'string' ? opts.recipientName.trim() : '';
  const greeting = name ? `你好 ${name}，` : '你好，';

  return [
    'Moonlight Gathering #001｜已收到你嘅參加申請',
    'Black Cat Under The Moon',
    '',
    greeting,
    '多謝你提交參加申請，我哋已經收到喇。',
    '',
    '聚會日期：2026年9月19日（六）下午 2:00–5:00（約 12 人）',
    '名額有限，會以先到先得安排。',
    '',
    '當報名人數達一定數量、可以成團時，我哋會再用電郵／Telegram 聯絡你，並邀請你加入 TG group。',
    '',
    '如有疑問，歡迎直接回覆呢封電郵。謝謝你願意一齊嚟月下認識新朋友。',
    '',
    'Black Cat Under The Moon · blcatunderthemoon@gmail.com',
  ].join('\n');
}
