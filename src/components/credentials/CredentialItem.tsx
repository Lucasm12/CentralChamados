import {
  CopyIcon,
  EyeIcon,
  EyeOffIcon,
  KeyRoundIcon,
  PencilIcon,
  Trash2Icon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useCopyToClipboard } from '@/hooks/useCopyToClipboard';
import { useRevealPassword } from '@/hooks/useRevealPassword';
import type { Credential } from '@/types';

const MASK = '••••••••';

interface CredentialItemProps {
  credential: Credential;
  /** Ambiente da credencial, para os nomes dos botões no leitor de tela. */
  context?: string;
  /** Sem estas ações a credencial aparece só para consulta (ex.: no chamado). */
  onEdit?: (credential: Credential) => void;
  onDelete?: (credential: Credential) => void;
}

/** Usuário e senha de um ambiente. A senha só sai do cofre quando alguém pede. */
export function CredentialItem({
  credential,
  context,
  onEdit,
  onDelete,
}: CredentialItemProps) {
  const copy = useCopyToClipboard();
  const {
    password,
    isLoading,
    reveal,
    hide,
    copy: copyPassword,
  } = useRevealPassword(credential.id);
  const isRevealed = password !== null;
  // Nome usado nos botões: "Administrador (Portal, Homologação)".
  const name = context ? `${credential.label} (${context})` : credential.label;

  return (
    <li className="bg-card min-w-0 rounded-lg border px-3 py-2 shadow-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1.5 text-sm font-medium">
          <KeyRoundIcon
            className="text-muted-foreground size-3.5 shrink-0"
            aria-hidden="true"
          />
          <span className="truncate">{credential.label}</span>
        </span>
        {(onEdit || onDelete) && (
          <div className="-mr-1 flex shrink-0">
            {onEdit && (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Editar credencial ${name}`}
                title="Editar"
                onClick={() => onEdit(credential)}
              >
                <PencilIcon />
              </Button>
            )}
            {onDelete && (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Excluir credencial ${name}`}
                title="Excluir"
                onClick={() => onDelete(credential)}
              >
                <Trash2Icon />
              </Button>
            )}
          </div>
        )}
      </div>

      <dl className="mt-1 grid gap-0.5 text-sm">
        <div className="flex min-w-0 items-center gap-2">
          <dt className="text-muted-foreground w-14 shrink-0 text-xs">
            Usuário
          </dt>
          <dd className="flex min-w-0 flex-1 items-center gap-1">
            <span className="truncate font-mono" title={credential.username}>
              {credential.username}
            </span>
            <Button
              variant="ghost"
              size="icon-sm"
              className="shrink-0"
              aria-label={`Copiar usuário de ${name}`}
              title="Copiar usuário"
              onClick={() => copy(credential.username, 'Usuário copiado.')}
            >
              <CopyIcon />
            </Button>
          </dd>
        </div>

        <div className="flex min-w-0 items-center gap-2">
          <dt className="text-muted-foreground w-14 shrink-0 text-xs">Senha</dt>
          <dd className="flex min-w-0 flex-1 items-center gap-1">
            <span className="truncate font-mono" aria-live="polite">
              {isRevealed ? (
                password
              ) : (
                <>
                  <span aria-hidden="true">{MASK}</span>
                  <span className="sr-only">oculta</span>
                </>
              )}
            </span>
            <Button
              variant="ghost"
              size="icon-sm"
              className="shrink-0"
              disabled={isLoading}
              aria-label={
                isRevealed
                  ? `Ocultar senha de ${name}`
                  : `Mostrar senha de ${name}`
              }
              aria-pressed={isRevealed}
              title={isRevealed ? 'Ocultar senha' : 'Mostrar senha'}
              onClick={isRevealed ? hide : reveal}
            >
              {isRevealed ? <EyeOffIcon /> : <EyeIcon />}
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              className="shrink-0"
              disabled={isLoading}
              aria-label={`Copiar senha de ${name}`}
              title="Copiar senha"
              onClick={copyPassword}
            >
              <CopyIcon />
            </Button>
          </dd>
        </div>
      </dl>

      {credential.notes && (
        <p className="text-muted-foreground mt-1 text-xs break-words whitespace-pre-wrap">
          {credential.notes}
        </p>
      )}
    </li>
  );
}

interface CredentialListProps {
  credentials: Credential[];
  context?: string;
  onEdit?: (credential: Credential) => void;
  /** Só aparece para quem pode excluir aquela credencial. */
  onDelete?: (credential: Credential) => void;
  canDelete?: (credential: Credential) => boolean;
}

export function CredentialList({
  credentials,
  context,
  onEdit,
  onDelete,
  canDelete = () => false,
}: CredentialListProps) {
  if (credentials.length === 0) {
    return (
      <p className="text-muted-foreground text-xs italic">
        Nenhuma credencial cadastrada
      </p>
    );
  }

  return (
    <ul className="grid gap-2" aria-label="Credenciais">
      {credentials.map((credential) => (
        <CredentialItem
          key={credential.id}
          credential={credential}
          context={context}
          onEdit={onEdit}
          onDelete={onDelete && canDelete(credential) ? onDelete : undefined}
        />
      ))}
    </ul>
  );
}
