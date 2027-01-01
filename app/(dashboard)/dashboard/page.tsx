'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';

import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { createClient } from '@/lib/supabase/client';
import {
  Loan,
  MonthlyDue,
  PaymentAllocation,
  Adjustment,
  Person,
  DashboardStats,
  ReminderTemplate,
} from '@/lib/types';
import {
  calculateDashboardStats,
  calculateDueRemaining,

  calculateDuePaid,
} from '@/lib/calculations';
import { formatINR } from '@/lib/utils/currency';
import { formatDateDisplay, getCurrentMonthStr, getTodayStr, getDaysRemainingInfo } from '@/lib/utils/date';
import { WhatsAppModal } from '@/components/people/WhatsAppModal';
import { PaymentFormModal } from '@/components/payments/PaymentFormModal';
import { CheckCircle, MessageSquare, PlusCircle, ArrowUpRight } from 'lucide-react';
import { format, subMonths } from 'date-fns';
import {
  CartesianGrid,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,

} from 'recharts';

interface PersonAttentionGroup {
  groupKey: string;
  personId: string | null;
  person: Person | null;
  totalPending: number;
  dueIds: string[];
  earliestDueDate: string;
  duesCount: number;
  hasOverdue: boolean;
  dueMonth: string;
}

export default function DashboardPage() {
  const supabase = createClient();
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState('All');
  const [loading, setLoading] = useState(true);

  const [loans, setLoans] = useState<Loan[]>([]);
  const [dues, setDues] = useState<MonthlyDue[]>([]);
  const [allocations, setAllocations] = useState<PaymentAllocation[]>([]);
  const [adjustments, setAdjustments] = useState<Adjustment[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [templates, setTemplates] = useState<ReminderTemplate[]>([]);

  // Modal State
  const [paymentModalPersonId, setPaymentModalPersonId] = useState<string | null>(null);
  const [selectedPersonForWhatsApp, setSelectedPersonForWhatsApp] = useState<{
    person: Person;
    dueAmount: number;
    paidAmount: number;
    remainingAmount: number;
    dueDate: string;
  } | null>(null);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      setFailed(false);
      const results = await Promise.all([
        supabase.from('loans').select('*'),
        supabase.from('monthly_dues').select('*'),
        supabase.from('payment_allocations').select('*'),
        supabase.from('adjustments').select('*'),
        supabase.from('people').select('*'),
        supabase.from('reminder_templates').select('*'),
      ]);
      if (results.some(result => result.error)) {
        setFailed(true);
        return;
      }
      const [
        { data: l },
        { data: d },
        { data: a },
        { data: adj },
        { data: p },
        { data: t },
      ] = results;
      if (l) setLoans(l);
      if (d) setDues(d);
      if (a) setAllocations(a);
      if (adj) setAdjustments(adj);
      if (p) setPeople(p);
      if (t) setTemplates(t);
    } catch (err) {
      setFailed(true);
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleQuickMarkPaid = async (dueIds: string[]) => {
    try {
      const { error } = await supabase
        .from('monthly_dues')
        .update({
          status: 'PAID',
          is_manually_adjusted: true,
          adjustment_reason: 'Quick marked paid from Dashboard',
          updated_at: new Date().toISOString(),
        })
        .in('id', dueIds);

      if (error) throw error;
      fetchDashboardData();
    } catch (err: any) {
      alert(err.message || 'Error marking due as paid');
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const currentMonth = getCurrentMonthStr();
  const today = getTodayStr();

  const stats: DashboardStats = calculateDashboardStats(
    loans,
    dues,
    allocations,
    adjustments,
    currentMonth,
    today
  );

  // Group pending/overdue dues by Person. Sums ALL dues for that borrower on their next target due date
  const attentionGroupMap = new Map<string, PersonAttentionGroup>();

  const todayDate = new Date();
  const maxUpcomingDate = new Date();
  maxUpcomingDate.setDate(todayDate.getDate() + 35);
  const maxUpcomingStr = maxUpcomingDate.toISOString().split('T')[0];

  const todayDayOfMonth = todayDate.getDate();

  dues.forEach((d) => {
    if (d.status === 'PAID' || d.status === 'WAIVED' || d.status === 'SKIPPED') return;
    const remaining = calculateDueRemaining(d, allocations);
    if (remaining <= 0) return;

    // Rule: Before the 5th of the month (day < 5), do NOT show next month's dues (due_month > currentMonth) on the dashboard!
    if (d.due_month > currentMonth && todayDayOfMonth < 5) return;

    // Only include dues that are OVERDUE or UPCOMING within next 35 days
    if (d.due_date > maxUpcomingStr && d.due_date > today) return;

    const groupKey = d.person_id || 'MYSELF';
    const personObj = d.person_id ? people.find((p) => p.id === d.person_id) || null : null;

    if (!attentionGroupMap.has(groupKey)) {
      attentionGroupMap.set(groupKey, {
        groupKey,
        personId: d.person_id || null,
        person: personObj,
        totalPending: remaining,
        dueIds: [d.id],
        earliestDueDate: d.due_date,
        duesCount: 1,
        hasOverdue: d.due_date < today,
        dueMonth: d.due_month,
      });
    } else {
      const grp = attentionGroupMap.get(groupKey)!;
      if (d.due_date < grp.earliestDueDate) {
        grp.earliestDueDate = d.due_date;
        grp.totalPending = remaining;
        grp.dueIds = [d.id];
        grp.duesCount = 1;
        grp.dueMonth = d.due_month;
      } else if (d.due_date === grp.earliestDueDate) {
        grp.totalPending += remaining;
        grp.dueIds.push(d.id);
        grp.duesCount += 1;
      }
      if (d.due_date < today) {
        grp.hasOverdue = true;
      }
    }
  });

  const personAttentionList = Array.from(attentionGroupMap.values()).sort((a, b) => {
    if (a.hasOverdue && !b.hasOverdue) return -1;
    if (!a.hasOverdue && b.hasOverdue) return 1;
    return a.earliestDueDate.localeCompare(b.earliestDueDate);
  });

  const chartData = Array.from({ length: 6 }, (_, index) => {
    const date = subMonths(todayDate, 5 - index);
    const month = format(date, 'yyyy-MM');
    const scheduled = dues.filter(d => d.due_month === month && !['WAIVED', 'SKIPPED'].includes(d.status));
    return {
      month: format(date, 'MMM'),
      expected: scheduled.reduce((sum, d) => sum + Number(d.current_amount), 0),
      received: scheduled.reduce((sum, d) => sum + calculateDuePaid(d, allocations), 0),
    };
  });
  const visible = personAttentionList.filter(group =>
    filter === 'All' || group.hasOverdue === (filter === 'Overdue')
  );

  if (loading) {
    return (
      <div className="space-y-6">
        <LoadingSkeleton className="h-32 w-full" />
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          <LoadingSkeleton className="h-24 w-full" />
          <LoadingSkeleton className="h-24 w-full" />
          <LoadingSkeleton className="h-24 w-full" />
        </div>
      </div>
    );
  }

  if (failed) return <EmptyState title="Couldn’t load your ledger" description="Check your connection and try again." actionLabel="Retry" onAction={fetchDashboardData}/>;

  return (
    <div className="overview">
      <div className="flex justify-between items-center">
        <h1>Overview</h1>
        <Link className="see-more" href="/reports">View reports <ArrowUpRight size={17}/></Link>
      </div>

      <div className="totals sheet">
        <section>
          <p>Outstanding balance</p>
          <strong>{formatINR(stats.total_outstanding)}</strong>
          <Link href="/people">{stats.pending_people_count} {stats.pending_people_count === 1 ? 'person' : 'people'} with dues <ArrowUpRight size={15}/></Link>
        </section>
        <section><p>Total given</p><strong>{formatINR(stats.total_given)}</strong><Link href="/loans">All loans <ArrowUpRight size={15}/></Link></section>
        <section><p>Total received</p><strong>{formatINR(stats.total_paid)}</strong><Link href="/payments">Payments <ArrowUpRight size={15}/></Link></section>
        <section><p>Overdue</p><strong className={stats.overdue_amount ? 'text-rose-600 dark:text-rose-400' : ''}>{formatINR(stats.overdue_amount)}</strong><Link href="/overdue">Review overdue <ArrowUpRight size={15}/></Link></section>
      </div>

      <div className="insights">
        <section className="sheet">
          <h2>Repayments</h2>
          <div className="chart-key"><span>Scheduled</span><span>Received</span> by due month</div>
          {chartData.some(d => d.expected || d.received) ?
          <div className="h-44 mt-4">
            <ResponsiveContainer>
              <BarChart data={chartData} barGap={3} margin={{left:0,right:0,top:6,bottom:0}}>
                <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="3 3"/>
                <XAxis dataKey="month" axisLine={false} tickLine={false} fontSize={12} stroke="var(--quiet)" />
                <YAxis width={55} axisLine={false} tickLine={false} fontSize={11} stroke="var(--quiet)" tickFormatter={v => '₹' + new Intl.NumberFormat('en-IN', {notation:'compact'}).format(v)}/>
                <Tooltip cursor={{fill:'var(--ground)'}} contentStyle={{background:'var(--paper)',borderColor:'var(--line)',borderRadius:10}} formatter={v => formatINR(Number(v))}/>
                <Bar isAnimationActive={false} dataKey="expected" fill="#a8bef7" name="Scheduled" radius={[4,4,0,0]} maxBarSize={24}/>
                <Bar isAnimationActive={false} dataKey="received" fill="#2355d0" name="Received" radius={[4,4,0,0]} maxBarSize={24}/>
              </BarChart>
            </ResponsiveContainer>
          </div> : <p className="h-44 grid place-items-center text-sm text-slate-500 dark:text-slate-400">No dues in the last six months.</p>}
        </section>
        <section className="cycle sheet">
          <h2>Active cycle</h2>
          <p>{stats.next_due_date ? (stats.next_due_date < today ? 'Due since ' : 'Next due ') + formatDateDisplay(stats.next_due_date) : 'No upcoming dues'}</p>
          <strong>{formatINR(stats.due_this_month)}</strong>
          <progress aria-label="Received in active cycle" max={stats.due_this_month || 1} value={stats.received_this_month}/>
          <p>{formatINR(stats.received_this_month)} received</p>
          <Link className="see-more" href="/calendar">Open calendar <ArrowUpRight size={16}/></Link>
        </section>
      </div>

      <section className="queue sheet">
        <div className="flex flex-wrap gap-3 items-center justify-between">
          <h2>Payments due</h2>
          <div className="tabs">
            {['All','Overdue','Upcoming'].map(tab => <button key={tab} aria-pressed={filter === tab} onClick={() => setFilter(tab)}>{tab}</button>)}
          </div>
        </div>
        {!visible.length && <p className="text-center py-10 text-sm text-slate-500 dark:text-slate-400">No {filter === 'All' ? 'pending' : filter.toLowerCase()} payments in this view.</p>}
        {visible.map(grp => (
          <article key={grp.groupKey}>
            <div className="flex gap-3 items-center min-w-0">
              <span className="initial">{grp.person?.name.charAt(0).toUpperCase() || 'M'}</span>
              <div className="min-w-0 break-words">
                {grp.person ? <Link className="hover:underline" href={'/people/' + grp.person.id}>{grp.person.name}</Link> : 'Myself'}
                <p>{grp.person?.phone ? '+91 ' + grp.person.phone : grp.person ? 'Borrower' : 'Personal loan'}</p>
              </div>
            </div>
            <div>{formatDateDisplay(grp.earliestDueDate)}<p>{getDaysRemainingInfo(grp.earliestDueDate,false).label}</p></div>
            <div>{formatINR(grp.totalPending)}<p>{grp.duesCount} {grp.duesCount === 1 ? 'item' : 'items'}</p></div>
            <div><Badge status={grp.hasOverdue ? 'OVERDUE' : 'PENDING'}/></div>
            <div className="row-actions">
              {grp.person && <Button variant="outline" size="sm" title="WhatsApp reminder" onClick={() => setSelectedPersonForWhatsApp({
                person: grp.person!, dueAmount: grp.totalPending, paidAmount: 0,
                remainingAmount: grp.totalPending, dueDate: grp.earliestDueDate
              })}><MessageSquare size={16}/></Button>}
              {grp.personId && <Button variant="outline" size="sm" onClick={() => setPaymentModalPersonId(grp.personId)}><PlusCircle size={15} className="mr-1"/>Payment</Button>}
              <Button size="sm" onClick={() => {
                if (window.confirm('Mark ' + formatINR(grp.totalPending) + ' for ' + (grp.person?.name || 'myself') + ' as paid?')) handleQuickMarkPaid(grp.dueIds);
              }}><CheckCircle size={15} className="mr-1"/>Mark paid</Button>
            </div>
          </article>
        ))}
      </section>

      {/* WhatsApp Modal */}
      {selectedPersonForWhatsApp && (
        <WhatsAppModal
          isOpen={!!selectedPersonForWhatsApp}
          onClose={() => setSelectedPersonForWhatsApp(null)}
          person={selectedPersonForWhatsApp.person}
          dueAmount={selectedPersonForWhatsApp.dueAmount}
          paidAmount={selectedPersonForWhatsApp.paidAmount}
          remainingAmount={selectedPersonForWhatsApp.remainingAmount}
          dueDate={selectedPersonForWhatsApp.dueDate}
          templates={templates}
        />
      )}

      {/* Payment Form Modal */}
      {paymentModalPersonId && (
        <PaymentFormModal
          isOpen={!!paymentModalPersonId}
          onClose={() => setPaymentModalPersonId(null)}
          defaultPersonId={paymentModalPersonId}
          people={people}
          loans={loans}
          dues={dues}
          allocations={allocations}
          onSuccess={fetchDashboardData}
        />
      )}
    </div>
  );
}
