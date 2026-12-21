import { Link, usePage } from '@inertiajs/react';
import {
    BookOpen,
    CalendarDays,
    FolderGit2,
    LayoutGrid,
    Repeat,
    Ticket,
    Users,
} from 'lucide-react';
import AppLogo from '@/components/app-logo';
import { NavFooter } from '@/components/nav-footer';
import { NavMain } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from '@/components/ui/sidebar';
import { dashboard } from '@/routes';
import type { Auth, NavItem } from '@/types';

const mainNavItems: NavItem[] = [
    {
        title: 'Dashboard',
        href: dashboard(),
        icon: LayoutGrid,
    },
    { title: 'Communities', href: '/communities', icon: Users },
    { title: 'Running Schedules', href: '/schedules', icon: CalendarDays },
    {
        title: 'Recurring Schedules',
        href: '/recurring-schedules',
        icon: Repeat,
    },
    { title: 'Events', href: '/events', icon: Ticket },
];

const footerNavItems: NavItem[] = [
    {
        title: 'Repository',
        href: 'https://github.com/laravel/react-starter-kit',
        icon: FolderGit2,
    },
    {
        title: 'Documentation',
        href: 'https://laravel.com/docs/starter-kits#react',
        icon: BookOpen,
    },
];

export function AppSidebar() {
    const { auth } = usePage().props as { auth: Auth };
    const canAccessDashboard =
        auth.user.global_role === 'super_admin' ||
        auth.user.community_memberships.some(
            ({ role }) => role === 'owner' || role === 'admin',
        );

    return (
        <Sidebar collapsible="icon" variant="inset">
            <SidebarHeader>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton size="lg" asChild>
                            {canAccessDashboard ? (
                                <Link href={dashboard()} prefetch>
                                    <AppLogo />
                                </Link>
                            ) : (
                                <span>
                                    <AppLogo />
                                </span>
                            )}
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>

            <SidebarContent>
                {canAccessDashboard && <NavMain items={mainNavItems} />}
            </SidebarContent>

            <SidebarFooter>
                <NavFooter items={footerNavItems} className="mt-auto" />
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
