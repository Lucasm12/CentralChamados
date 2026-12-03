-- Cofre de senhas — credenciais dos ambientes (senha no Supabase Vault) e chamados
-- vinculados a ambientes
-- (idempotente; rodar depois de 20261203120000_central_ambientes.sql)
--
-- O que muda:
--   * ambiente passa a ser só de homologação ou de produção;
--   * cada ambiente guarda credenciais (identificação, usuário e senha). A senha fica
--     criptografada no Supabase Vault; a tabela guarda só o id do segredo;
--   * qualquer pessoa logada pode revelar uma senha; cada revelação vai para a auditoria;
--   * chamado vira número + título, vinculado a um ou mais ambientes. Saem do chamado:
--     status, links, "como testar", responsável e sistema (o sistema vem do ambiente).

-- ── Ambientes: só homologação e produção ───────────────────────────────────────

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.environments WHERE kind NOT IN ('homologacao', 'producao')
  ) THEN
    RAISE EXCEPTION
      'Há ambientes de desenvolvimento cadastrados. Exclua-os ou mude o tipo antes de rodar esta migration.';
  END IF;
END;
$$;

ALTER TABLE public.environments DROP CONSTRAINT IF EXISTS ck_environments_kind;
ALTER TABLE public.environments
  ADD CONSTRAINT ck_environments_kind CHECK (kind IN ('homologacao', 'producao'));

-- ── Chamados: número + título ──────────────────────────────────────────────────

DROP FUNCTION IF EXISTS public.ticket_status_counts(uuid, uuid, text);

ALTER TABLE public.tickets
  DROP COLUMN IF EXISTS status,
  DROP COLUMN IF EXISTS homolog_url,
  DROP COLUMN IF EXISTS production_url,
  DROP COLUMN IF EXISTS notes,
  DROP COLUMN IF EXISTS developer_id,
  DROP COLUMN IF EXISTS system_id;

CREATE UNIQUE INDEX IF NOT EXISTS uq_tickets_code ON public.tickets (lower(code));

-- ── Vínculo chamado ↔ ambiente ─────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.ticket_environments (
  id              uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id       uuid         NOT NULL REFERENCES public.tickets (id) ON DELETE CASCADE,
  -- RESTRICT: ambiente ligado a chamado não pode sumir sem aviso
  environment_id  uuid         NOT NULL REFERENCES public.environments (id) ON DELETE RESTRICT,
  created_by      uuid         NOT NULL DEFAULT auth.uid() REFERENCES public.profiles (id),
  created_at      timestamptz  NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_ticket_environments_ticket_environment
  ON public.ticket_environments (ticket_id, environment_id);
CREATE INDEX IF NOT EXISTS idx_ticket_environments_environment_id
  ON public.ticket_environments (environment_id);

-- ── Credenciais dos ambientes ──────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.environment_credentials (
  id              uuid          PRIMARY KEY DEFAULT gen_random_uuid(),
  environment_id  uuid          NOT NULL REFERENCES public.environments (id) ON DELETE CASCADE,
  label           varchar(80)   NOT NULL,  -- ex.: Perfil gestor, Administrador
  username        varchar(200)  NOT NULL,
  secret_id       uuid          NOT NULL,  -- id do segredo no Supabase Vault; a senha nunca fica aqui
  notes           varchar(500)  NOT NULL DEFAULT '',
  created_by      uuid          NOT NULL DEFAULT auth.uid() REFERENCES public.profiles (id),
  created_at      timestamptz   NOT NULL DEFAULT now(),
  updated_by      uuid          REFERENCES public.profiles (id),
  updated_at      timestamptz,
  CONSTRAINT ck_environment_credentials_label CHECK (char_length(btrim(label)) BETWEEN 1 AND 80),
  CONSTRAINT ck_environment_credentials_username
    CHECK (char_length(btrim(username)) BETWEEN 1 AND 200)
);

CREATE INDEX IF NOT EXISTS idx_environment_credentials_environment_id
  ON public.environment_credentials (environment_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_environment_credentials_secret_id
  ON public.environment_credentials (secret_id);

-- ── Auditoria: nova ação REVEAL (alguém viu ou copiou uma senha) ───────────────

ALTER TABLE privado.audit_logs DROP CONSTRAINT IF EXISTS ck_audit_logs_action;
ALTER TABLE privado.audit_logs
  ADD CONSTRAINT ck_audit_logs_action CHECK (action IN ('INSERT', 'UPDATE', 'DELETE', 'REVEAL'));

-- ── Funções ────────────────────────────────────────────────────────────────────

-- Salva o chamado e troca os ambientes vinculados numa transação só.
-- SECURITY INVOKER: o RLS de quem chama continua valendo.
CREATE OR REPLACE FUNCTION public.save_ticket(
  p_id               uuid,
  p_code             text,
  p_title            text,
  p_environment_ids  uuid[]
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_id uuid;
BEGIN
  IF p_environment_ids IS NULL OR cardinality(p_environment_ids) = 0 THEN
    RAISE EXCEPTION 'ticket_environments_required' USING ERRCODE = 'P0001';
  END IF;
  IF cardinality(p_environment_ids) > 20 THEN
    RAISE EXCEPTION 'ticket_environments_too_many' USING ERRCODE = 'P0001';
  END IF;

  IF p_id IS NULL THEN
    INSERT INTO public.tickets (code, title)
    VALUES (btrim(p_code), btrim(p_title))
    RETURNING id INTO v_id;
  ELSE
    UPDATE public.tickets
       SET code = btrim(p_code), title = btrim(p_title)
     WHERE id = p_id
    RETURNING id INTO v_id;
    IF v_id IS NULL THEN
      RAISE EXCEPTION 'ticket_not_found' USING ERRCODE = 'P0002';
    END IF;
  END IF;

  DELETE FROM public.ticket_environments
   WHERE ticket_id = v_id
     AND environment_id <> ALL (p_environment_ids);

  INSERT INTO public.ticket_environments (ticket_id, environment_id)
  SELECT DISTINCT v_id, env_id
    FROM unnest(p_environment_ids) AS env_id
  ON CONFLICT (ticket_id, environment_id) DO NOTHING;

  RETURN v_id;
END;
$$;

-- As funções de credencial são SECURITY DEFINER porque só o dono do banco acessa o
-- Vault. Por isso conferem o login por conta própria (o RLS não se aplica ao dono).

CREATE OR REPLACE FUNCTION public.create_credential(
  p_environment_id  uuid,
  p_label           text,
  p_username        text,
  p_password        text,
  p_notes           text DEFAULT ''
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_secret_id uuid;
  v_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;
  IF p_password IS NULL OR p_password = '' THEN
    RAISE EXCEPTION 'credential_password_required' USING ERRCODE = 'P0001';
  END IF;
  IF char_length(p_password) > 500 THEN
    RAISE EXCEPTION 'credential_password_too_long' USING ERRCODE = 'P0001';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.environments e WHERE e.id = p_environment_id) THEN
    RAISE EXCEPTION 'environment_not_found' USING ERRCODE = 'P0002';
  END IF;

  v_secret_id := vault.create_secret(p_password, NULL, 'Central de Ambientes: senha de credencial');

  INSERT INTO public.environment_credentials (environment_id, label, username, secret_id, notes)
  VALUES (
    p_environment_id,
    btrim(p_label),
    btrim(p_username),
    v_secret_id,
    COALESCE(btrim(p_notes), '')
  )
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

-- p_password nulo ou vazio mantém a senha atual.
CREATE OR REPLACE FUNCTION public.update_credential(
  p_id        uuid,
  p_label     text,
  p_username  text,
  p_password  text DEFAULT NULL,
  p_notes     text DEFAULT ''
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_secret_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;
  IF p_password IS NOT NULL AND char_length(p_password) > 500 THEN
    RAISE EXCEPTION 'credential_password_too_long' USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.environment_credentials
     SET label = btrim(p_label),
         username = btrim(p_username),
         notes = COALESCE(btrim(p_notes), '')
   WHERE id = p_id
  RETURNING secret_id INTO v_secret_id;

  IF v_secret_id IS NULL THEN
    RAISE EXCEPTION 'credential_not_found' USING ERRCODE = 'P0002';
  END IF;

  IF p_password IS NOT NULL AND p_password <> '' THEN
    PERFORM vault.update_secret(v_secret_id, p_password);
    INSERT INTO privado.audit_logs (table_name, record_id, action, user_id, changed_columns)
    VALUES ('environment_credentials', p_id, 'UPDATE', auth.uid(), ARRAY['password']);
  END IF;
END;
$$;

-- Devolve a senha e registra na auditoria quem pediu.
CREATE OR REPLACE FUNCTION public.reveal_credential_password(p_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_password text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;

  SELECT d.decrypted_secret
    INTO v_password
    FROM public.environment_credentials c
    JOIN vault.decrypted_secrets d ON d.id = c.secret_id
   WHERE c.id = p_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'credential_not_found' USING ERRCODE = 'P0002';
  END IF;

  INSERT INTO privado.audit_logs (table_name, record_id, action, user_id)
  VALUES ('environment_credentials', p_id, 'REVEAL', auth.uid());

  RETURN v_password;
END;
$$;

-- Credencial excluída (direto ou junto com o ambiente): apaga a senha do Vault.
CREATE OR REPLACE FUNCTION public.delete_credential_secret()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  DELETE FROM vault.secrets WHERE id = OLD.secret_id;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.save_ticket(uuid, text, text, uuid[]) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.create_credential(uuid, text, text, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.update_credential(uuid, text, text, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.reveal_credential_password(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.delete_credential_secret() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_ticket(uuid, text, text, uuid[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_credential(uuid, text, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_credential(uuid, text, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reveal_credential_password(uuid) TO authenticated;

-- ── Gatilhos ───────────────────────────────────────────────────────────────────

DROP TRIGGER IF EXISTS trg_environment_credentials_tracking ON public.environment_credentials;
CREATE TRIGGER trg_environment_credentials_tracking
  BEFORE INSERT OR UPDATE ON public.environment_credentials
  FOR EACH ROW EXECUTE FUNCTION public.set_tracking_columns();

DROP TRIGGER IF EXISTS trg_environment_credentials_audit ON public.environment_credentials;
CREATE TRIGGER trg_environment_credentials_audit
  AFTER INSERT OR UPDATE OR DELETE ON public.environment_credentials
  FOR EACH ROW EXECUTE FUNCTION public.write_audit_log();

DROP TRIGGER IF EXISTS trg_environment_credentials_secret ON public.environment_credentials;
CREATE TRIGGER trg_environment_credentials_secret
  AFTER DELETE ON public.environment_credentials
  FOR EACH ROW EXECUTE FUNCTION public.delete_credential_secret();

DROP TRIGGER IF EXISTS trg_ticket_environments_audit ON public.ticket_environments;
CREATE TRIGGER trg_ticket_environments_audit
  AFTER INSERT OR DELETE ON public.ticket_environments
  FOR EACH ROW EXECUTE FUNCTION public.write_audit_log();

-- ── Permissões e RLS ───────────────────────────────────────────────────────────

ALTER TABLE public.ticket_environments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.environment_credentials ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.ticket_environments, public.environment_credentials FROM anon, authenticated;

GRANT SELECT, INSERT, DELETE ON public.ticket_environments TO authenticated;

-- Credencial: leitura sem o secret_id; criar e alterar só pelas funções acima.
GRANT SELECT (id, environment_id, label, username, notes, created_by, created_at, updated_by, updated_at)
  ON public.environment_credentials TO authenticated;
GRANT DELETE ON public.environment_credentials TO authenticated;

DROP POLICY IF EXISTS ticket_environments_select ON public.ticket_environments;
CREATE POLICY ticket_environments_select ON public.ticket_environments
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS ticket_environments_insert ON public.ticket_environments;
CREATE POLICY ticket_environments_insert ON public.ticket_environments
  FOR INSERT TO authenticated WITH CHECK (created_by = (SELECT auth.uid()));

-- Desvincular faz parte de editar o chamado, que qualquer membro pode.
DROP POLICY IF EXISTS ticket_environments_delete ON public.ticket_environments;
CREATE POLICY ticket_environments_delete ON public.ticket_environments
  FOR DELETE TO authenticated USING (true);

DROP POLICY IF EXISTS environment_credentials_select ON public.environment_credentials;
CREATE POLICY environment_credentials_select ON public.environment_credentials
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS environment_credentials_delete ON public.environment_credentials;
CREATE POLICY environment_credentials_delete ON public.environment_credentials
  FOR DELETE TO authenticated
  USING (created_by = (SELECT auth.uid()) OR (SELECT public.is_admin()));
