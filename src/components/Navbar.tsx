'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { LogOut, LogIn, ShieldCheck, UserCheck } from 'lucide-react';
import type { SessionUser } from '@/lib/types';

interface NavbarProps {
  user: SessionUser | null;
}

export function Navbar({ user }: NavbarProps) {
  const router = useRouter();
  const pathname = usePathname();

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  };

  const homeHref =
    user?.role === 'admin'
      ? '/super-admin'
      : user?.role === 'academy'
        ? '/admin'
        : user?.role === 'parent'
          ? '/parent'
          : '/';

  return (
    <header className="sticky top-0 z-30 w-full border-b border-slate-200/80 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Link href={homeHref} className="flex items-center gap-2.5 group">
          <img
            src="/logo.png"
            alt="CHATTERBOX JUNIOR 로고"
            className="h-9 w-9 rounded-xl object-cover border border-slate-200/80 shadow-xs transition-transform group-hover:scale-105"
          />
          <div className="leading-tight">
            <div className="text-sm font-bold tracking-tight text-slate-900">
              채터박스 주니어
            </div>
            <div className="text-[10px] font-medium tracking-[0.08em] text-slate-400">
              CHATTERBOX JUNIOR
            </div>
          </div>
        </Link>

        {/* Center/Right Navigation Links */}
        {user && (
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            {user.role === 'student' && (
              <>
                <Link
                  href="/"
                  className={
                    pathname === '/'
                      ? 'text-[#0f9f9a] font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }
                >
                  대시보드
                </Link>
                <Link
                  href="/homeworks"
                  className={
                    pathname.startsWith('/homeworks') ||
                    pathname.startsWith('/study') ||
                    pathname.startsWith('/puzzle')
                      ? 'text-[#0f9f9a] font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }
                >
                  쉐도잉 · 퍼즐
                </Link>
                <Link
                  href="/freetalking"
                  className={
                    pathname.startsWith('/freetalking')
                      ? 'text-[#0f9f9a] font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }
                >
                  원어민 프리토킹
                </Link>
              </>
            )}
            {user.role === 'admin' && (
              <Link
                href="/super-admin"
                className={
                  pathname.startsWith('/super-admin')
                    ? 'text-[#0f9f9a] font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }
              >
                학원 계정 관리
              </Link>
            )}
            {user.role === 'academy' && (
              <Link
                href="/admin"
                className={
                  pathname.startsWith('/admin')
                    ? 'text-[#0f9f9a] font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }
              >
                {user.academyName ? `${user.academyName} 관리` : '학생 통합 관리'}
              </Link>
            )}
            {user.role === 'parent' && (
              <Link
                href="/parent"
                className={
                  pathname.startsWith('/parent')
                    ? 'text-[#0f9f9a] font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }
              >
                일일 학습 리포트
              </Link>
            )}
          </nav>
        )}

        <div className="flex items-center gap-2.5">
          {user ? (
            <>
              <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700">
                {user.role === 'admin' && <ShieldCheck className="h-3.5 w-3.5 text-[#0f9f9a]" />}
                {user.role === 'parent' && <UserCheck className="h-3.5 w-3.5 text-[#0f9f9a]" />}
                {user.name}
                {user.role === 'student' ? ' 학생' : ''}
              </span>
              <button
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-600 transition hover:border-[#18c2bd] hover:text-[#0f9f9a]"
              >
                <LogOut className="h-3.5 w-3.5" />
                로그아웃
              </button>
            </>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#18c2bd] px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-[#0f9f9a]"
            >
              <LogIn className="h-3.5 w-3.5" />
              로그인
            </Link>
          )}
        </div>
      </div>

      {/* Mobile Nav Strip for Students */}
      {user?.role === 'student' && (
        <div className="flex md:hidden items-center justify-center gap-5 border-t border-slate-100 bg-white px-4 py-2 text-xs font-medium">
          <Link
            href="/"
            className={
              pathname === '/' ? 'text-[#0f9f9a] font-bold' : 'text-slate-600'
            }
          >
            대시보드
          </Link>
          <Link
            href="/homeworks"
            className={
              pathname.startsWith('/homeworks') ||
              pathname.startsWith('/study') ||
              pathname.startsWith('/puzzle')
                ? 'text-[#0f9f9a] font-bold'
                : 'text-slate-600'
            }
          >
            쉐도잉 · 퍼즐
          </Link>
          <Link
            href="/freetalking"
            className={
              pathname.startsWith('/freetalking')
                ? 'text-[#0f9f9a] font-bold'
                : 'text-slate-600'
            }
          >
            원어민 프리토킹
          </Link>
        </div>
      )}
    </header>
  );
}
