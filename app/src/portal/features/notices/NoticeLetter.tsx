// Management notice on letterhead. Inline styles with fixed colours so the
// sheet looks the same in light and dark themes and when rasterised to PDF.

import { forwardRef, type CSSProperties } from 'react';
import { useSettings, type Notice } from '@/data';
import { toBanglaDigits } from '@/i18n/digits';

const INK = '#173A43';
const GOLD = '#B8924A';
const MUTED = '#5B6B70';
const PAPER = '#FFFDF8';

const BN_RE = /[ঀ-৿]/;

/** Text shown for a notice in the viewer's language (Bangla-only notices stay Bangla). */
export function noticeText(n: Notice, lang: 'en' | 'bn') {
  const title = lang === 'bn' && n.titleBn ? n.titleBn : n.title;
  const body = lang === 'bn' && n.bodyBn ? n.bodyBn : n.body;
  return { title, body, bangla: BN_RE.test(title + body) };
}

export function noticeRef(n: Notice): string {
  if (n.refNo) return n.refNo;
  const year = n.publishedAt.slice(0, 4);
  const num = [...n.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 997, 7);
  return `LP/MGT/${year}/${String(num).padStart(3, '0')}`;
}

const LABELS = {
  bn: {
    company: 'লেকসাইড প্যাভিলিয়ন লিমিটেড',
    office: 'ব্যবস্থাপনা কার্যালয়',
    notice: 'নোটিশ',
    ref: 'স্মারক নং',
    date: 'তারিখ',
    subject: 'বিষয়',
    salutation: 'সম্মানিত বিনিয়োগকারী ও মালিকবৃন্দ,',
    closing: 'ধন্যবাদান্তে,',
    signer: 'মোঃ আরিফুল হক',
    designation: 'ব্যবস্থাপনা পরিচালক',
    demo: 'ডেমো নোটিশ ও স্বাক্ষর: শুধুমাত্র প্রদর্শনের উদ্দেশ্যে',
  },
  en: {
    company: 'Lakeside Pavilion Ltd',
    office: 'Management Office',
    notice: 'NOTICE',
    ref: 'Ref',
    date: 'Date',
    subject: 'Subject',
    salutation: 'Dear investors and owners,',
    closing: 'Sincerely,',
    signer: 'Md. Ariful Haque',
    designation: 'Managing Director',
    demo: 'Demo notice and signature for preview purposes only',
  },
} as const;

function formatDate(iso: string, bangla: boolean): string {
  const d = new Date(iso);
  const s = d.toLocaleDateString(bangla ? 'bn-BD' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  return bangla ? toBanglaDigits(s) : s;
}

/** Hand-drawn style signature (demo). */
function Signature() {
  return (
    <svg width="168" height="56" viewBox="0 0 168 56" fill="none" aria-hidden>
      <path
        d="M6 40c8-18 14-30 20-30 5 0-2 26 2 26 5 0 10-22 15-22 4 0 0 18 4 18 6 0 9-14 14-14 3 0 1 10 5 10 5 0 8-8 13-8 4 0 2 8 7 8 6 0 12-12 18-12 3 0 3 6 7 6 7 0 14-10 22-12M30 46c30-4 70-6 120-4"
        stroke="#1F3F8F"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Emblem({ size = 46 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden>
      <rect width="40" height="40" rx="11" fill={INK} />
      <path d="M9 29V19h6v-5h6v-4h6v4h4v15H9z" fill="#FAFDFC" opacity="0.92" />
      <path d="M15 22h16M15 25.5h16M21 18h10" stroke={INK} strokeWidth="1.2" opacity="0.5" />
      <path d="M7 32.5c3 0 3-1.5 6-1.5s3 1.5 6 1.5 3-1.5 6-1.5 3 1.5 6 1.5" stroke="#E7C990" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export interface NoticeLetterProps {
  notice: Notice;
  lang: 'en' | 'bn';
  /** Fixed A4-proportioned width for PDF capture; omit for a fluid on-screen sheet. */
  fixedWidth?: number;
  className?: string;
}

export const NoticeLetter = forwardRef<HTMLDivElement, NoticeLetterProps>(function NoticeLetter({ notice, lang, fixedWidth, className }, ref) {
  const settings = useSettings();
  const { title, body, bangla } = noticeText(notice, lang);
  const L = bangla ? LABELS.bn : LABELS.en;
  const digits = (s: string) => (bangla ? toBanglaDigits(s) : s);
  const font = bangla ? "'Noto Sans Bengali', 'DM Sans Variable', system-ui, sans-serif" : "'DM Sans Variable', 'DM Sans', system-ui, sans-serif";

  const sheet: CSSProperties = {
    position: 'relative',
    width: fixedWidth ?? '100%',
    minHeight: fixedWidth ? Math.round(fixedWidth * 1.414) : undefined,
    background: PAPER,
    color: '#1d2a2e',
    fontFamily: font,
    padding: fixedWidth ? '44px 56px 36px' : 'clamp(20px, 5vw, 44px) clamp(18px, 6vw, 56px) clamp(20px, 4vw, 36px)',
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
  };

  return (
    <div ref={ref} style={sheet} className={className} lang={bangla ? 'bn' : 'en'}>
      {/* watermark */}
      <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: 0.045, pointerEvents: 'none' }} aria-hidden>
        <Emblem size={340} />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 8, background: `linear-gradient(90deg, ${INK} 0 70%, ${GOLD} 70% 100%)` }} aria-hidden />

      {/* letterhead */}
      <header style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 14, paddingBottom: 14, borderBottom: `2px solid ${INK}` }}>
        <Emblem />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontFamily: "'Manrope Variable', 'Manrope', sans-serif", fontWeight: 800, fontSize: 21, letterSpacing: '0.04em', color: INK, textTransform: 'uppercase' }}>Lakeside Pavilion</div>
          <div style={{ fontFamily: "'Noto Sans Bengali', sans-serif", fontSize: 13, color: GOLD, fontWeight: 600 }}>লেকসাইড প্যাভিলিয়ন লিমিটেড</div>
        </div>
        <div style={{ textAlign: 'right', fontSize: 10.5, lineHeight: 1.5, color: MUTED, fontFamily: "'DM Sans Variable', sans-serif" }}>
          <div>{settings.office.address}</div>
          <div>{settings.contact.phone} · {settings.contact.email}</div>
        </div>
      </header>
      <div style={{ height: 3, marginTop: 3, background: GOLD, opacity: 0.6 }} aria-hidden />

      {/* meta */}
      <div style={{ position: 'relative', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginTop: 18, fontSize: 13, color: MUTED }}>
        <span>{L.ref}: <strong style={{ color: '#1d2a2e', fontFamily: 'ui-monospace, Menlo, monospace', fontWeight: 600 }}>{noticeRef(notice)}</strong></span>
        <span>{L.date}: <strong style={{ color: '#1d2a2e', fontWeight: 600 }}>{formatDate(notice.publishedAt, bangla)}</strong></span>
      </div>

      <div style={{ position: 'relative', textAlign: 'center', margin: '22px 0 16px' }}>
        <span style={{ display: 'inline-block', padding: '5px 26px', border: `1.5px solid ${INK}`, borderRadius: 4, color: INK, fontWeight: 700, fontSize: 15, letterSpacing: bangla ? 0 : '0.25em' }}>{L.notice}</span>
      </div>

      <p style={{ position: 'relative', margin: 0, fontSize: 15, lineHeight: 1.6 }}>
        <strong>{L.subject}:</strong> <strong style={{ color: INK }}>{title}</strong>
      </p>

      <div style={{ position: 'relative', marginTop: 16, fontSize: 14.5, lineHeight: 1.85, flex: 1 }}>
        <p style={{ margin: '0 0 10px' }}>{L.salutation}</p>
        {body.split(/\n{2,}|\n/).filter(Boolean).map((para, i) => (
          <p key={i} style={{ margin: '0 0 10px', textAlign: 'justify' }}>{digits(para)}</p>
        ))}
      </div>

      {/* signature */}
      <div style={{ position: 'relative', marginTop: 26, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16 }}>
        <div style={{ fontSize: 14 }}>
          <div>{L.closing}</div>
          <div style={{ marginTop: 4 }}><Signature /></div>
          <div style={{ borderTop: `1px solid ${MUTED}`, paddingTop: 6, width: 210 }}>
            <div style={{ fontWeight: 700, color: INK }}>{L.signer}</div>
            <div style={{ fontSize: 13, color: MUTED }}>{L.designation}</div>
            <div style={{ fontSize: 13, color: MUTED }}>{L.company}</div>
          </div>
        </div>
        <div style={{ width: 92, height: 92, borderRadius: '50%', border: `2px solid ${GOLD}`, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: 'rotate(-12deg)', opacity: 0.85 }} aria-hidden>
          <div style={{ width: 78, height: 78, borderRadius: '50%', border: `1px dashed ${GOLD}`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: GOLD, fontSize: 9, fontWeight: 700, textAlign: 'center', lineHeight: 1.25, letterSpacing: '0.06em' }}>
            <span>LAKESIDE</span>
            <span>PAVILION</span>
            <span style={{ fontSize: 8, fontWeight: 500 }}>{L.office}</span>
          </div>
        </div>
      </div>

      <footer style={{ position: 'relative', marginTop: 22, paddingTop: 10, borderTop: `1px solid #d9d2c3`, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6, fontSize: 10.5, color: MUTED }}>
        <span>{L.demo}</span>
        <span>{L.company} · {L.office}</span>
      </footer>
    </div>
  );
});
