'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function PatientTabs({ tabs }: { tabs: { name: string; href: string }[] }) {
  const pathname = usePathname();

  return (
    <div className="flex gap-6 md:gap-8 mt-6 md:mt-8 -mb-[17px] md:-mb-[25px] overflow-x-auto">
      {tabs.map((tab) => {
        const isActive = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={`
              pb-3 md:pb-4 text-sm font-medium transition-colors border-b-2 whitespace-nowrap
              ${isActive
                ? 'border-brand text-brand'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }
            `}
          >
            {tab.name}
          </Link>
        );
      })}
    </div>
  );
}
