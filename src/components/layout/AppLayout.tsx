import { Suspense, useState } from 'react';
import { NavLink, Outlet } from 'react-router';
import {
  ChevronDownIcon,
  KeyRoundIcon,
  LayersIcon,
  LogOutIcon,
  ServerIcon,
  TicketIcon,
  UserPenIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { ChangePasswordDialog } from '@/components/auth/ChangePasswordDialog';
import { ProfileDialog } from '@/components/auth/ProfileDialog';
import { Avatar } from '@/components/common/Avatar';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useAuth } from '@/hooks/useAuth';
import { toFriendlyError } from '@/lib/errors';
import { cn } from '@/lib/utils';
import { FullPageSpinner } from './FullPageSpinner';

const NAV_ITEMS = [
  { to: '/', label: 'Chamados', icon: TicketIcon, end: true },
  {
    to: '/ambientes',
    label: 'Ambientes e senhas',
    icon: ServerIcon,
    end: false,
  },
];

export function AppLayout() {
  const { session, profile, isAdmin, signOut } = useAuth();
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isPasswordOpen, setIsPasswordOpen] = useState(false);

  async function handleSignOut() {
    try {
      await signOut();
    } catch (error) {
      toast.error(toFriendlyError(error).message);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col bg-slate-100">
      <a
        href="#conteudo"
        className="text-primary sr-only z-50 rounded-md bg-white px-3 py-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Pular para o conteúdo
      </a>

      <header className="app-band border-b border-white/10 text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-2.5">
          <NavLink
            to="/"
            className="flex min-h-11 items-center gap-2.5 rounded-lg font-semibold tracking-tight outline-none focus-visible:ring-3 focus-visible:ring-white/60"
          >
            <span
              className="grid size-8 place-items-center rounded-lg bg-white/15 ring-1 ring-white/25"
              aria-hidden="true"
            >
              <LayersIcon className="size-4" />
            </span>
            Central de Ambientes
          </NavLink>

          <nav
            aria-label="Principal"
            className="order-last flex w-full gap-1 sm:order-none sm:w-auto"
          >
            {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  cn(
                    'inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-white/60 md:min-h-9',
                    isActive
                      ? 'bg-white/15 text-white ring-1 ring-white/20'
                      : 'text-white/85 hover:bg-white/10 hover:text-white'
                  )
                }
              >
                <Icon className="size-4" aria-hidden="true" />
                {label}
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto">
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  className="max-w-60 gap-2 pl-1.5 text-white hover:bg-white/10 hover:text-white focus-visible:ring-white/60 aria-expanded:bg-white/15 aria-expanded:text-white"
                >
                  <Avatar
                    name={profile?.name}
                    className="bg-white/20 text-white"
                  />
                  <span className="sr-only sm:not-sr-only sm:truncate">
                    {profile?.name ?? 'Minha conta'}
                  </span>
                  <ChevronDownIcon aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuLabel className="flex items-center gap-2.5 font-normal">
                  <Avatar name={profile?.name} className="size-9 text-xs" />
                  <span className="min-w-0">
                    <span className="text-foreground block truncate font-medium">
                      {profile?.name}
                    </span>
                    <span className="text-muted-foreground block truncate text-xs">
                      {session?.user.email}
                    </span>
                    {isAdmin && (
                      <span className="text-primary block text-xs font-medium">
                        Administrador
                      </span>
                    )}
                  </span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => setIsProfileOpen(true)}>
                  <UserPenIcon aria-hidden="true" />
                  Alterar meu nome
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setIsPasswordOpen(true)}>
                  <KeyRoundIcon aria-hidden="true" />
                  Alterar senha
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={handleSignOut}>
                  <LogOutIcon aria-hidden="true" />
                  Sair
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      <main id="conteudo" className="flex flex-1 flex-col">
        <Suspense fallback={<FullPageSpinner />}>
          <Outlet />
        </Suspense>
      </main>

      <ProfileDialog open={isProfileOpen} onOpenChange={setIsProfileOpen} />
      <ChangePasswordDialog
        open={isPasswordOpen}
        onOpenChange={setIsPasswordOpen}
        email={session?.user.email ?? ''}
      />
    </div>
  );
}
