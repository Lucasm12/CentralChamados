import { Suspense, useState } from 'react';
import { NavLink, Outlet } from 'react-router';
import {
  ChevronDownIcon,
  KeyRoundIcon,
  LayersIcon,
  LogOutIcon,
  UserPenIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { ChangePasswordDialog } from '@/components/auth/ChangePasswordDialog';
import { ProfileDialog } from '@/components/auth/ProfileDialog';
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
  { to: '/', label: 'Chamados', end: true },
  { to: '/ambientes', label: 'Ambientes e senhas', end: false },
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
    <div className="flex min-h-dvh flex-col bg-slate-50">
      <a
        href="#conteudo"
        className="bg-primary text-primary-foreground sr-only z-50 rounded-md px-3 py-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Pular para o conteúdo
      </a>

      <header className="bg-card border-b">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-2">
          <NavLink
            to="/"
            className="flex min-h-11 items-center gap-2 font-semibold"
          >
            <span
              className="bg-primary text-primary-foreground rounded-lg p-1.5"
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
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'focus-visible:ring-ring/50 inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium outline-none focus-visible:ring-3 md:min-h-9',
                    isActive
                      ? 'bg-primary/10 text-primary'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto">
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="max-w-56">
                  <span className="truncate">
                    {profile?.name ?? 'Minha conta'}
                  </span>
                  <ChevronDownIcon aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="truncate font-normal">
                  {session?.user.email}
                  {isAdmin && (
                    <span className="text-muted-foreground block text-xs">
                      Administrador
                    </span>
                  )}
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

      <main id="conteudo" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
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
