import { useState } from 'react';
import { MessageSquareText, PhoneCall, Send, Ticket } from 'lucide-react';
import { tickets, useProperties, useStore, type SupportTicket, type User } from '@/data';
import { Badge, statusTone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Drawer } from '@/components/ui/Drawer';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { cn } from '@/lib/cn';
import { useT } from '@/i18n/useT';
import { displayName, useFmt, useResult } from '../shared/usePortal';

export function TicketList({ list, user }: { list: SupportTicket[]; user: User }) {
  const { t } = useT();
  const fmt = useFmt();
  const [openId, setOpenId] = useState<string | null>(null);
  const open = list.find((x) => x.id === openId);
  return (
    <Card as="section" padding="none">
      <div className="flex items-center justify-between gap-2 px-4 pt-4 sm:px-5">
        <h2 className="flex items-center gap-2 font-display text-base font-semibold">
          <Ticket className="size-4 text-brand" aria-hidden />
          {t('portalC.support.myTickets')}
        </h2>
        <span className="text-sm text-text-3">{fmt.number(list.length)}</span>
      </div>
      {list.length === 0 ? (
        <EmptyState size="sm" icon={<Ticket />} title={t('portalC.support.noTickets')} description={t('portalC.support.noTicketsHint')} />
      ) : (
        <ul className="mt-3 divide-y divide-line" role="list">
          {list.map((tk) => {
            const last = tk.messages[tk.messages.length - 1];
            return (
              <li key={tk.id}>
                <button type="button" onClick={() => setOpenId(tk.id)} className="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-2 focus-visible:outline-none focus-visible:shadow-focus sm:px-5">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{tk.subject}</span>
                    <span className="mt-0.5 block line-clamp-1 text-xs text-text-3">{last?.text}</span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1">
                    <Badge tone={statusTone(tk.status, { open: 'info', pending: 'warn', closed: 'neutral' })} size="sm">
                      {t(`status.${tk.status}`)}
                    </Badge>
                    <time dateTime={last?.at ?? tk.createdAt} className="text-xs text-text-3">
                      {fmt.relative(last?.at ?? tk.createdAt)}
                    </time>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <TicketDrawer ticket={open} user={user} onClose={() => setOpenId(null)} />
    </Card>
  );
}

function TicketDrawer({ ticket, user, onClose }: { ticket?: SupportTicket; user: User; onClose: () => void }) {
  const { t, lang } = useT();
  const fmt = useFmt();
  const run = useResult();
  const staff = useStore((st) => st.state.staff);
  const [reply, setReply] = useState('');
  const send = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticket) return;
    if (run(tickets.replyTicket(user.id, ticket.id, reply), t('portalC.support.replySent'))) setReply('');
  };
  return (
    <Drawer
      open={!!ticket}
      onClose={onClose}
      title={ticket?.subject}
      description={ticket ? `${ticket.id} · ${fmt.dateTime(ticket.createdAt)}` : undefined}
      size="lg"
      footer={
        ticket && ticket.status !== 'closed' ? (
          <form onSubmit={send} className="flex w-full items-end gap-2">
            <Textarea aria-label={t('community.reply')} placeholder={t('portalC.support.replyPlaceholder')} value={reply} onChange={(e) => setReply(e.target.value)} rows={2} wrapperClassName="flex-1" />
            <Button type="submit" icon={<Send />} disabled={!reply.trim()}>
              {t('community.reply')}
            </Button>
          </form>
        ) : ticket ? (
          <p className="w-full text-sm text-text-3">{t('portalC.support.ticketClosed')}</p>
        ) : undefined
      }
    >
      {ticket && (
        <div className="space-y-3">
          <Badge tone={statusTone(ticket.status, { open: 'info', pending: 'warn', closed: 'neutral' })}>{t(`status.${ticket.status}`)}</Badge>
          {ticket.messages.map((m, i) => {
            const mine = m.by === user.id;
            const who = mine ? displayName(user, lang) : displayName(staff[m.by], lang) || t('portalC.support.team');
            return (
              <div key={i} className={cn('flex flex-col', mine ? 'items-end' : 'items-start')}>
                <div className={cn('max-w-[85%] rounded-xl px-3.5 py-2.5 text-sm', mine ? 'rounded-br-sm bg-brand text-on-brand' : 'rounded-bl-sm bg-surface-2 text-text')}>{m.text}</div>
                <span className="mt-1 text-2xs text-text-3">
                  {who} · {fmt.dateTime(m.at)}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </Drawer>
  );
}

export function NewTicketForm({ user }: { user: User }) {
  const { t } = useT();
  const run = useResult();
  const [subject, setSubject] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const res = tickets.createTicket(user.id, subject, text);
    setBusy(false);
    if (run(res, t('portalC.support.ticketCreated'))) {
      setSubject('');
      setText('');
    }
  };
  return (
    <Card as="section">
      <h2 className="flex items-center gap-2 font-display text-base font-semibold">
        <MessageSquareText className="size-4 text-brand" aria-hidden />
        {t('portalC.support.newTicket')}
      </h2>
      <form onSubmit={submit} className="mt-3 flex flex-col gap-3">
        <Input label={t('portalC.support.subject')} value={subject} onChange={(e) => setSubject(e.target.value)} required maxLength={120} />
        <Textarea label={t('portalC.support.message')} value={text} onChange={(e) => setText(e.target.value)} required rows={4} maxLength={2000} placeholder={t('portalC.support.messagePlaceholder')} />
        <Button type="submit" loading={busy} disabled={!subject.trim() || !text.trim()}>
          {t('common.submit')}
        </Button>
        <p className="text-xs text-text-3">{t('portalC.support.sla')}</p>
      </form>
    </Card>
  );
}

const SLOTS = ['10:00-11:00', '11:00-12:00', '12:00-13:00', '14:00-15:00', '15:00-16:00', '16:00-17:00'];

export function CallbackForm({ user }: { user: User }) {
  const { t, lang } = useT();
  const run = useResult();
  const properties = useProperties();
  const today = new Date().toISOString().slice(0, 10);
  const [date, setDate] = useState(today);
  const [slot, setSlot] = useState(SLOTS[0]);
  const [topic, setTopic] = useState('');
  const [propertyId, setPropertyId] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const res = tickets.bookCallback({ userId: user.id, name: user.name, phone: user.phone, preferredTime: `${date} ${slot}`, topic: topic.trim() || t('portalC.support.callbackDefaultTopic'), propertyId: propertyId || undefined, lang });
    setBusy(false);
    if (run(res, t('portalC.support.callbackBooked'))) setTopic('');
  };
  return (
    <Card as="section">
      <h2 className="flex items-center gap-2 font-display text-base font-semibold">
        <PhoneCall className="size-4 text-brand" aria-hidden />
        {t('portalC.support.callback')}
      </h2>
      <p className="mt-1 text-sm text-text-3">{t('portalC.support.callbackHint', { phone: user.phone })}</p>
      <form onSubmit={submit} className="mt-3 grid gap-3 sm:grid-cols-2">
        <Input label={t('portalC.support.date')} type="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} required />
        <Select label={t('portalC.support.timeSlot')} value={slot} onChange={setSlot} options={SLOTS.map((s) => ({ value: s, label: s }))} />
        <Select label={t('portalC.notices.filterProperty')} value={propertyId} onChange={setPropertyId} placeholder={t('common.optional')} options={properties.map((p) => ({ value: p.id, label: lang === 'bn' && p.nameBn ? p.nameBn : p.name }))} wrapperClassName="sm:col-span-2" />
        <Input label={t('portalC.support.topic')} value={topic} onChange={(e) => setTopic(e.target.value)} placeholder={t('portalC.support.topicPlaceholder')} wrapperClassName="sm:col-span-2" maxLength={140} />
        <Button type="submit" loading={busy} className="sm:col-span-2">
          {t('portalC.support.bookCallback')}
        </Button>
      </form>
    </Card>
  );
}
