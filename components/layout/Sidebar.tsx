'use client';

import { Brand } from './Brand';
import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Users,
  CreditCard,
  Receipt,
  AlertCircle,
  Calendar as CalendarIcon,
  BarChart3,
  Building2,
  Settings,

} from 'lucide-react';

const NAV_ITEMS = [
  { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { label: 'People', href: '/people', icon: Users },
  { label: 'Loans', href: '/loans', icon: CreditCard },
  { label: 'Payments', href: '/payments', icon: Receipt },
  { label: 'Overdue', href: '/overdue', icon: AlertCircle },
  { label: 'Calendar', href: '/calendar', icon: CalendarIcon },
  { label: 'Reports', href: '/reports', icon: BarChart3 },
  { label: 'Loan Sources', href: '/loan-sources', icon: Building2 },
  { label: 'Settings', href: '/settings', icon: Settings },
];

export const Sidebar: React.FC = () => {
  const pathname = usePathname();

  return (
    <aside className="rail hidden md:flex">
      <Link href="/dashboard"><Brand /></Link>
      <nav aria-label="Main">
        {NAV_ITEMS.map(({ href, label, icon: Icon }, i) => (
          <React.Fragment key={href}>
            {i === 0 && <small>Ledger</small>}
            {i === 4 && <small>Tracking</small>}
            {i === 7 && <small>Manage</small>}
            <Link href={href} aria-current={pathname === href || pathname.startsWith(href + '/') ? 'page' : undefined}>
              <Icon size={19}/>{label}
            </Link>
          </React.Fragment>
        ))}
      </nav>
      <div className="rail-print" aria-hidden />
    </aside>
  );
};
