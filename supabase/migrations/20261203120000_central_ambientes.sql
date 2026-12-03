-- Central de Ambientes — perfis, sistemas, ambientes, chamados e auditoria
-- (idempotente; aplicar com `supabase db push` ou colando no SQL Editor do Supabase)
--
-- Regras de acesso (RLS):
--   * só usuário logado (authenticated) lê ou grava; anon não acessa nada;
--   * qualquer membro cria e altera sistemas, ambientes e chamados (ferramenta colaborativa
--     da equipe; a auditoria registra quem alterou);
--   * excluir: só quem criou o registro ou um admin;
--   * perfil: cada um altera só o próprio nome; o papel (admin/member) muda só pelo SQL Editor.

CREATE SCHEMA IF NOT EXISTS privado;
REVOKE ALL ON SCHEMA privado FROM PUBLIC;

-- ── Perfis ─────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.profiles (
  id          uuid          PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  name        varchar(120)  NOT NULL,
  role        varchar(16)   NOT NULL DEFAULT 'member',
  created_at  timestamptz   NOT NULL DEFAULT now(),
  updated_at  timestamptz,
  CONSTRAINT ck_profiles_role CHECK (role IN ('admin', 'member')),
  CONSTRAINT ck_profiles_name CHECK (char_length(btrim(name)) BETWEEN 1 AND 120)
);

-- ── Sistemas ───────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.systems (
  id              uuid          PRIMARY KEY DEFAULT gen_random_uuid(),
  name            varchar(80)   NOT NULL,
  description     varchar(300)  NOT NULL DEFAULT '',
  repository_url  varchar(500)  NOT NULL DEFAULT '',
  created_by      uuid          NOT NULL DEFAULT auth.uid() REFERENCES public.profiles (id),
  created_at      timestamptz   NOT NULL DEFAULT now(),
  updated_by      uuid          REFERENCES public.profiles (id),
  updated_at      timestamptz,
  CONSTRAINT ck_systems_name CHECK (char_length(btrim(name)) BETWEEN 2 AND 80),
  CONSTRAINT ck_systems_repository_url
    CHECK (repository_url = '' OR repository_url ~* '^https?://[^[:space:]]+$')
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_systems_name ON public.systems (lower(name));

-- ── Ambientes de cada sistema ──────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.environments (
  id          uuid           PRIMARY KEY DEFAULT gen_random_uuid(),
  system_id   uuid           NOT NULL REFERENCES public.systems (id) ON DELETE CASCADE,
  kind        varchar(16)    NOT NULL,
  name        varchar(80)    NOT NULL,  -- ex.: Portal, Painel admin, API (Swagger)
  url         varchar(500)   NOT NULL,
  notes       varchar(1000)  NOT NULL DEFAULT '',  -- instruções de acesso; nunca senhas
  created_by  uuid           NOT NULL DEFAULT auth.uid() REFERENCES public.profiles (id),
  created_at  timestamptz    NOT NULL DEFAULT now(),
  updated_by  uuid           REFERENCES public.profiles (id),
  updated_at  timestamptz,
  CONSTRAINT ck_environments_kind
    CHECK (kind IN ('desenvolvimento', 'homologacao', 'producao')),
  CONSTRAINT ck_environments_name CHECK (char_length(btrim(name)) BETWEEN 2 AND 80),
  CONSTRAINT ck_environments_url CHECK (url ~* '^https?://[^[:space:]]+$')
);

CREATE INDEX IF NOT EXISTS idx_environments_system_id ON public.environments (system_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_environments_system_kind_name
  ON public.environments (system_id, kind, lower(name));

-- ── Chamados ───────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.tickets (
  id                uuid           PRIMARY KEY DEFAULT gen_random_uuid(),
  code              varchar(40)    NOT NULL,  -- número do chamado na ferramenta de origem
  title             varchar(200)   NOT NULL,
  system_id         uuid           NOT NULL REFERENCES public.systems (id) ON DELETE RESTRICT,
  developer_id      uuid           NOT NULL REFERENCES public.profiles (id),
  status            varchar(16)    NOT NULL DEFAULT 'desenvolvimento',
  homolog_url       varchar(500)   NOT NULL DEFAULT '',
  production_url    varchar(500)   NOT NULL DEFAULT '',
  notes             varchar(2000)  NOT NULL DEFAULT '',  -- como testar; nunca senhas
  created_by        uuid           NOT NULL DEFAULT auth.uid() REFERENCES public.profiles (id),
  created_at        timestamptz    NOT NULL DEFAULT now(),
  updated_by        uuid           REFERENCES public.profiles (id),
  updated_at        timestamptz,
  -- ordena a listagem pela última movimentação (criação ou alteração)
  last_activity_at  timestamptz    GENERATED ALWAYS AS (COALESCE(updated_at, created_at)) STORED,
  CONSTRAINT ck_tickets_status
    CHECK (status IN ('desenvolvimento', 'homologacao', 'reprovado', 'aprovado', 'producao')),
  CONSTRAINT ck_tickets_code CHECK (char_length(btrim(code)) BETWEEN 1 AND 40),
  CONSTRAINT ck_tickets_title CHECK (char_length(btrim(title)) BETWEEN 3 AND 200),
  CONSTRAINT ck_tickets_homolog_url_format
    CHECK (homolog_url = '' OR homolog_url ~* '^https?://[^[:space:]]+$'),
  CONSTRAINT ck_tickets_production_url_format
    CHECK (production_url = '' OR production_url ~* '^https?://[^[:space:]]+$'),
  -- chamado que chegou à homologação precisa do link para o QA validar
  CONSTRAINT ck_tickets_homolog_url_required
    CHECK (status NOT IN ('homologacao', 'reprovado', 'aprovado') OR homolog_url <> ''),
  -- chamado em produção precisa do link de produção
  CONSTRAINT ck_tickets_production_url_required
    CHECK (status <> 'producao' OR production_url <> '')
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_tickets_system_code ON public.tickets (system_id, lower(code));
CREATE INDEX IF NOT EXISTS idx_tickets_last_activity ON public.tickets (last_activity_at DESC);
CREATE INDEX IF NOT EXISTS idx_tickets_status_last_activity
  ON public.tickets (status, last_activity_at DESC);
CREATE INDEX IF NOT EXISTS idx_tickets_system_id ON public.tickets (system_id);
CREATE INDEX IF NOT EXISTS idx_tickets_developer_id ON public.tickets (developer_id);

-- ── Auditoria (schema privado, fora da API; guarda só identificadores) ────────

CREATE TABLE IF NOT EXISTS privado.audit_logs (
  id               bigint       GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  table_name       varchar(64)  NOT NULL,
  record_id        uuid         NOT NULL,
  action           varchar(8)   NOT NULL,
  user_id          uuid,        -- nulo quando a alteração veio do painel do Supabase
  changed_columns  text[]       NOT NULL DEFAULT '{}',
  created_at       timestamptz  NOT NULL DEFAULT now(),
  CONSTRAINT ck_audit_logs_action CHECK (action IN ('INSERT', 'UPDATE', 'DELETE'))
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_table_record
  ON privado.audit_logs (table_name, record_id, created_at DESC);

-- ── Funções ────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'
  );
$$;

-- Preenche as colunas de rastreio. Quem grava pela API não consegue forjar autoria.
CREATE OR REPLACE FUNCTION public.set_tracking_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.created_by := COALESCE(auth.uid(), NEW.created_by);
    NEW.created_at := now();
    NEW.updated_by := NULL;
    NEW.updated_at := NULL;
  ELSE
    NEW.created_by := OLD.created_by;
    NEW.created_at := OLD.created_at;
    NEW.updated_by := COALESCE(auth.uid(), NEW.updated_by);
    NEW.updated_at := now();
  END IF;
  RETURN NEW;
END;
$$;

-- Perfil: o próprio usuário só muda o nome; id e data de criação ficam fixos.
CREATE OR REPLACE FUNCTION public.set_profile_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  NEW.id := OLD.id;
  NEW.created_at := OLD.created_at;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- Grava a auditoria em privado.audit_logs. SECURITY DEFINER porque o usuário logado
-- não tem acesso ao schema privado; search_path fixo para não ser sequestrado.
CREATE OR REPLACE FUNCTION public.write_audit_log()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_record_id uuid;
  v_changed text[] := '{}';
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_record_id := OLD.id;
  ELSE
    v_record_id := NEW.id;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    SELECT COALESCE(array_agg(n.key ORDER BY n.key), '{}')
      INTO v_changed
      FROM jsonb_each(to_jsonb(NEW)) AS n
     WHERE n.value IS DISTINCT FROM (to_jsonb(OLD) -> n.key)
       AND n.key NOT IN ('updated_at', 'updated_by', 'last_activity_at');
  END IF;

  INSERT INTO privado.audit_logs (table_name, record_id, action, user_id, changed_columns)
  VALUES (TG_TABLE_NAME, v_record_id, TG_OP, auth.uid(), v_changed);

  RETURN NULL;
END;
$$;

-- Cria o perfil quando um usuário é cadastrado no Supabase Auth.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (id, name)
  VALUES (
    NEW.id,
    left(
      COALESCE(
        NULLIF(btrim(NEW.raw_user_meta_data ->> 'name'), ''),
        NULLIF(split_part(NEW.email, '@', 1), ''),
        'Usuário'
      ),
      120
    )
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

-- Contagem de chamados por status, com os mesmos filtros da listagem.
CREATE OR REPLACE FUNCTION public.ticket_status_counts(
  p_system_id     uuid DEFAULT NULL,
  p_developer_id  uuid DEFAULT NULL,
  p_search        text DEFAULT NULL
)
RETURNS TABLE (status varchar, total bigint)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT t.status, count(*)::bigint AS total
    FROM public.tickets t
   WHERE (p_system_id IS NULL OR t.system_id = p_system_id)
     AND (p_developer_id IS NULL OR t.developer_id = p_developer_id)
     AND (
       p_search IS NULL
       OR btrim(p_search) = ''
       OR t.code ILIKE '%' || left(p_search, 100) || '%'
       OR t.title ILIKE '%' || left(p_search, 100) || '%'
     )
   GROUP BY t.status;
$$;

-- Funções de gatilho não são chamadas pela API; as demais, só por usuário logado.
REVOKE ALL ON FUNCTION public.set_tracking_columns() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.set_profile_updated_at() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.write_audit_log() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.ticket_status_counts(uuid, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.ticket_status_counts(uuid, uuid, text) TO authenticated;

-- ── Gatilhos ───────────────────────────────────────────────────────────────────

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_profile_updated_at();

DROP TRIGGER IF EXISTS trg_systems_tracking ON public.systems;
CREATE TRIGGER trg_systems_tracking
  BEFORE INSERT OR UPDATE ON public.systems
  FOR EACH ROW EXECUTE FUNCTION public.set_tracking_columns();

DROP TRIGGER IF EXISTS trg_environments_tracking ON public.environments;
CREATE TRIGGER trg_environments_tracking
  BEFORE INSERT OR UPDATE ON public.environments
  FOR EACH ROW EXECUTE FUNCTION public.set_tracking_columns();

DROP TRIGGER IF EXISTS trg_tickets_tracking ON public.tickets;
CREATE TRIGGER trg_tickets_tracking
  BEFORE INSERT OR UPDATE ON public.tickets
  FOR EACH ROW EXECUTE FUNCTION public.set_tracking_columns();

DROP TRIGGER IF EXISTS trg_systems_audit ON public.systems;
CREATE TRIGGER trg_systems_audit
  AFTER INSERT OR UPDATE OR DELETE ON public.systems
  FOR EACH ROW EXECUTE FUNCTION public.write_audit_log();

DROP TRIGGER IF EXISTS trg_environments_audit ON public.environments;
CREATE TRIGGER trg_environments_audit
  AFTER INSERT OR UPDATE OR DELETE ON public.environments
  FOR EACH ROW EXECUTE FUNCTION public.write_audit_log();

DROP TRIGGER IF EXISTS trg_tickets_audit ON public.tickets;
CREATE TRIGGER trg_tickets_audit
  AFTER INSERT OR UPDATE OR DELETE ON public.tickets
  FOR EACH ROW EXECUTE FUNCTION public.write_audit_log();

-- Perfis de usuários que já existiam antes desta migration.
INSERT INTO public.profiles (id, name)
SELECT u.id,
       left(
         COALESCE(
           NULLIF(btrim(u.raw_user_meta_data ->> 'name'), ''),
           NULLIF(split_part(u.email, '@', 1), ''),
           'Usuário'
         ),
         120
       )
  FROM auth.users u
ON CONFLICT (id) DO NOTHING;

-- ── Permissões e RLS ───────────────────────────────────────────────────────────

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.systems ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.environments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE privado.audit_logs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.profiles, public.systems, public.environments, public.tickets FROM anon;
REVOKE ALL ON privado.audit_logs FROM anon, authenticated;

-- Perfil: leitura para todos os logados; alteração só da coluna name.
REVOKE ALL ON public.profiles FROM authenticated;
GRANT SELECT ON public.profiles TO authenticated;
GRANT UPDATE (name) ON public.profiles TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE
  ON public.systems, public.environments, public.tickets TO authenticated;

DROP POLICY IF EXISTS profiles_select ON public.profiles;
CREATE POLICY profiles_select ON public.profiles
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS profiles_update_own ON public.profiles;
CREATE POLICY profiles_update_own ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = (SELECT auth.uid()))
  WITH CHECK (id = (SELECT auth.uid()));

DROP POLICY IF EXISTS systems_select ON public.systems;
CREATE POLICY systems_select ON public.systems
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS systems_insert ON public.systems;
CREATE POLICY systems_insert ON public.systems
  FOR INSERT TO authenticated WITH CHECK (created_by = (SELECT auth.uid()));

DROP POLICY IF EXISTS systems_update ON public.systems;
CREATE POLICY systems_update ON public.systems
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS systems_delete ON public.systems;
CREATE POLICY systems_delete ON public.systems
  FOR DELETE TO authenticated
  USING (created_by = (SELECT auth.uid()) OR (SELECT public.is_admin()));

DROP POLICY IF EXISTS environments_select ON public.environments;
CREATE POLICY environments_select ON public.environments
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS environments_insert ON public.environments;
CREATE POLICY environments_insert ON public.environments
  FOR INSERT TO authenticated WITH CHECK (created_by = (SELECT auth.uid()));

DROP POLICY IF EXISTS environments_update ON public.environments;
CREATE POLICY environments_update ON public.environments
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS environments_delete ON public.environments;
CREATE POLICY environments_delete ON public.environments
  FOR DELETE TO authenticated
  USING (created_by = (SELECT auth.uid()) OR (SELECT public.is_admin()));

DROP POLICY IF EXISTS tickets_select ON public.tickets;
CREATE POLICY tickets_select ON public.tickets
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS tickets_insert ON public.tickets;
CREATE POLICY tickets_insert ON public.tickets
  FOR INSERT TO authenticated WITH CHECK (created_by = (SELECT auth.uid()));

DROP POLICY IF EXISTS tickets_update ON public.tickets;
CREATE POLICY tickets_update ON public.tickets
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS tickets_delete ON public.tickets;
CREATE POLICY tickets_delete ON public.tickets
  FOR DELETE TO authenticated
  USING (created_by = (SELECT auth.uid()) OR (SELECT public.is_admin()));
