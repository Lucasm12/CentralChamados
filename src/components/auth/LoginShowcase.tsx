import {
  EyeIcon,
  KeyRoundIcon,
  LayersIcon,
  LinkIcon,
  ShieldCheckIcon,
} from 'lucide-react';
import { KindBadge } from '@/components/common/KindBadge';
import type { EnvironmentKind } from '@/types';

const FEATURES = [
  {
    icon: LinkIcon,
    title: 'Links por ambiente',
    text: 'Homologação e produção de cada sistema.',
  },
  {
    icon: KeyRoundIcon,
    title: 'Senhas no cofre',
    text: 'Criptografadas e mostradas só quando você pede.',
  },
  {
    icon: ShieldCheckIcon,
    title: 'Acesso registrado',
    text: 'Cada senha revelada fica na auditoria.',
  },
];

/** Painel azul da tela de login: marca, chamada e uma prévia do sistema. */
export function LoginShowcase() {
  return (
    <section className="login-hero relative overflow-hidden text-white">
      <div
        className="login-grid pointer-events-none absolute inset-0"
        aria-hidden="true"
      />

      <div className="relative flex h-full flex-col gap-6 px-6 py-8 sm:px-10 sm:py-10 lg:justify-between lg:gap-10 lg:px-14 lg:py-12">
        <div className="flex items-center gap-3">
          <span
            className="grid size-10 place-items-center rounded-xl bg-white/15 ring-1 ring-white/25"
            aria-hidden="true"
          >
            <LayersIcon className="size-5" />
          </span>
          <span className="text-lg font-semibold tracking-tight">
            Central de Ambientes
          </span>
        </div>

        <div className="animate-in fade-in slide-in-from-bottom-4 max-w-xl duration-700">
          <p className="text-3xl/tight font-semibold tracking-tight text-balance sm:text-4xl/tight xl:text-5xl/tight">
            Tudo para testar o chamado, sem precisar pedir.
          </p>
          <p className="mt-3 max-w-md text-base text-white/85 sm:mt-4">
            Links e acessos de homologação e produção de cada sistema, num lugar
            só.
          </p>
        </div>

        <ProductPreview />

        <ul className="hidden gap-6 sm:grid sm:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <li key={title} className="grid content-start gap-1.5">
              <Icon className="size-5 text-sky-200" aria-hidden="true" />
              <span className="text-sm font-semibold">{title}</span>
              <span className="text-sm text-white/80">{text}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Ilustração de um chamado como ele aparece no sistema. Só decorativa. */
function ProductPreview() {
  return (
    <div
      aria-hidden="true"
      className="animate-in fade-in slide-in-from-bottom-8 relative hidden w-full max-w-md select-none delay-150 duration-1000 fill-mode-both lg:tall:block"
    >
      <div className="absolute inset-x-6 -top-3 h-full rounded-2xl bg-white/10 ring-1 ring-white/15" />
      <div className="relative rounded-2xl bg-white p-4 text-slate-900 shadow-2xl shadow-black/30">
        <p className="font-mono text-xs font-semibold text-slate-500">1532</p>
        <p className="text-sm font-medium">
          Filtro por data no relatório de atendimentos
        </p>
        <div className="mt-3 grid gap-2">
          <PreviewEnvironment
            kind="homologacao"
            url="hom.portal.exemplo.gov.br"
            username="gestor.hom"
          />
          <PreviewEnvironment
            kind="producao"
            url="portal.exemplo.gov.br"
            username="admin.prod"
          />
        </div>
      </div>
    </div>
  );
}

function PreviewEnvironment({
  kind,
  url,
  username,
}: {
  kind: EnvironmentKind;
  url: string;
  username: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 p-3">
      <div className="flex items-center gap-2 text-sm">
        <KindBadge kind={kind} />
        <span className="font-medium">Portal</span>
      </div>
      <p className="text-primary mt-1 flex items-center gap-1.5 text-sm font-medium">
        <LinkIcon className="size-3.5" />
        {url}
      </p>
      <div className="mt-2 flex items-center gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs">
        <KeyRoundIcon className="size-3.5 text-slate-500" />
        <span className="font-mono">{username}</span>
        <span className="ml-auto font-mono tracking-widest text-slate-500">
          ••••••••
        </span>
        <EyeIcon className="size-3.5 text-slate-500" />
      </div>
    </div>
  );
}
