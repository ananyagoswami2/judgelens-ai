'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ScanSearch, History, PanelsTopLeft, House } from 'lucide-react';

const links=[
  {href:'/',label:'Overview',icon:House},
  {href:'/audit',label:'Workspace',icon:PanelsTopLeft},
  {href:'/history',label:'History',icon:History},
];

export function AppShell({children}:{children:React.ReactNode}){
  const path=usePathname();
  const editing=path==='/audit'||path==='/playground';
  return <>
    <header className="site-header no-print">
      <div className="masthead">
        <Link href="/" className="brand"><span><ScanSearch size={21}/></span>JudgeLens AI</Link>
        <nav aria-label="Main">
          {links.map(({href,label,icon:Icon})=><Link key={href} href={href}
            aria-current={(href==='/audit'?editing:path===href)?'page':undefined}><Icon size={16}/>{label}</Link>)}
        </nav>
        <Link href="/#about" className="about-link">About</Link>
      </div>
    </header>
    <main className={editing?'site-main':'site-main narrow'}>{children}</main>
    <footer className="site-footer no-print">For problem preparation and authorized review. Follow your contest rules.</footer>
  </>;
}
