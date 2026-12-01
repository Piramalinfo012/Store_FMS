import './AppMotion.css';
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';
import Sidebar from '@/components/element/Sidebar';
import MobileBottomNav from '@/components/element/MobileBottomNav';
import { useEffect, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { RotateCw } from 'lucide-react';
import { toast } from 'sonner';
import { useSheets } from '@/context/SheetsContext';
import { useIsMobile } from '@/hooks/use-mobile';
import type { RouteAttributes } from './types';

const PULL_THRESHOLD = 65;
const MAX_PULL = 96;

export default ({ routes }: { routes: RouteAttributes[] }) => {
    const { pathname } = useLocation();
    const isMobile = useIsMobile();
    const { updateAll, allLoading } = useSheets();
    const mainRef = useRef<HTMLElement>(null);

    // Pull-to-refresh state (mobile)
    const [pullDistance, setPullDistance] = useState(0);
    const touchStartYRef = useRef<number | null>(null);
    const touchStartXRef = useRef<number | null>(null);
    const pullingRef = useRef(false);

    // Double-back to exit state (mobile)
    const lastBackPressRef = useRef<number>(0);
    const exitAllowedRef = useRef(false);

    useEffect(() => {
        mainRef.current?.scrollTo({ top: 0, left: 0, behavior: 'instant' });
        window.scrollTo(0, 0);
    }, [pathname]);

    useEffect(() => {
        if (!isMobile || pathname !== '/') return;
        if (!window.history.state?.appExitGuard) {
            window.history.pushState({ appExitGuard: true }, '', window.location.href);
        }

        const handlePopState = () => {
            if (exitAllowedRef.current) return;
            const now = Date.now();
            if (now - lastBackPressRef.current < 2000) {
                exitAllowedRef.current = true;
                window.history.back();
                return;
            }
            lastBackPressRef.current = now;
            toast.info('Press back again to exit', { duration: 1800 });
            window.history.pushState({ appExitGuard: true }, '', window.location.href);
        };

        window.addEventListener('popstate', handlePopState);
        return () => window.removeEventListener('popstate', handlePopState);
    }, [isMobile, pathname]);

    const handleTouchStart = (e: React.TouchEvent<HTMLElement>) => {
        if (!isMobile || allLoading) return;
        const mainEl = mainRef.current;
        if (!mainEl || mainEl.scrollTop > 2) return;
        const target = e.target as HTMLElement | null;
        if (target?.closest('[role="dialog"], [data-radix-popper-content-wrapper]')) return;
        touchStartYRef.current = e.touches[0].clientY;
        touchStartXRef.current = e.touches[0].clientX;
        pullingRef.current = false;
    };

    const handleTouchMove = (e: React.TouchEvent<HTMLElement>) => {
        if (!isMobile || touchStartYRef.current === null || touchStartXRef.current === null) return;
        const mainEl = mainRef.current;
        if (!mainEl || mainEl.scrollTop > 2) {
            touchStartYRef.current = null;
            setPullDistance(0);
            return;
        }
        const dy = e.touches[0].clientY - touchStartYRef.current;
        const dx = Math.abs(e.touches[0].clientX - touchStartXRef.current);
        if (!pullingRef.current && dx > Math.abs(dy)) {
            touchStartYRef.current = null;
            return;
        }
        if (dy > 10) {
            pullingRef.current = true;
            setPullDistance(Math.min(MAX_PULL, Math.round((dy - 10) * 0.55)));
        } else if (pullingRef.current) {
            setPullDistance(0);
        }
    };

    const handleTouchEnd = () => {
        if (pullingRef.current && pullDistance >= PULL_THRESHOLD && !allLoading) {
            updateAll();
        }
        touchStartYRef.current = null;
        touchStartXRef.current = null;
        pullingRef.current = false;
        setPullDistance(0);
    };

    return (
        <div className="flex w-full h-dvh overflow-hidden">
                <SidebarProvider>
                    <Sidebar items={routes} />
                    <SidebarInset>
                        <main
                            ref={mainRef}
                            onTouchStart={handleTouchStart}
                            onTouchMove={handleTouchMove}
                            onTouchEnd={handleTouchEnd}
                            onTouchCancel={handleTouchEnd}
                            className="flex-1 overflow-y-auto overscroll-contain rounded-md pb-20 md:pb-0"
                        >
                            {isMobile && (pullDistance > 0 || allLoading) && (
                                <div
                                    className="flex items-center justify-center overflow-hidden transition-all duration-150"
                                    style={{ height: allLoading && pullDistance === 0 ? 0 : Math.max(pullDistance, 36) }}
                                >
                                    {pullDistance > 0 && (
                                        <div className="inline-flex items-center gap-1.5 rounded-full border border-[#C9BDAF] bg-[#FAF8F4] px-3 py-1 text-[11px] font-semibold text-[#2F4034] shadow-xs">
                                            <RotateCw
                                                className={`size-3.5 text-[#4F6354] ${
                                                    pullDistance >= PULL_THRESHOLD ? 'animate-spin' : ''
                                                }`}
                                            />
                                            <span>
                                                {pullDistance >= PULL_THRESHOLD
                                                    ? 'Release to refresh'
                                                    : 'Pull down to refresh'}
                                            </span>
                                        </div>
                                    )}
                                </div>
                            )}
                            <div key={pathname} className="store-page-enter min-h-full">
                                <Outlet />
                            </div>
                        </main>
                    </SidebarInset>
                    <MobileBottomNav items={routes} />
                </SidebarProvider>
        </div>
    );
};
