-- Piporé Salvaje: esquema de la base de datos (Supabase)
-- Pegar completo en Supabase > SQL Editor > New query > Run.

create extension if not exists postgis with schema extensions;

-- Registros de fauna
create table if not exists public.registros (
  id uuid primary key default gen_random_uuid(),
  creado timestamptz not null default now(),
  fecha timestamp,
  especie text,
  comun text,
  grupo text,
  origen text,
  cat text,
  flags text,
  protegida boolean not null default false,
  tipo text,
  cantidad integer check (cantidad > 0 and cantidad < 100000),
  nota text check (char_length(nota) <= 1000),
  lat double precision not null check (lat between -90 and 90),
  lon double precision not null check (lon between -180 and 180),
  ubicacion_origen text,
  eco text,
  depto text,
  foto text,
  sonido text,
  estado text not null default 'pendiente' check (estado in ('pendiente','validado','rechazado')),
  autor uuid default auth.uid(),
  revisor uuid,
  revisado timestamptz,
  geom extensions.geometry(Point,4326) generated always as (extensions.st_setsrid(extensions.st_makepoint(lon, lat), 4326)) stored
);
-- Para bases creadas con una versión anterior del esquema:
alter table public.registros add column if not exists sonido text;
create index if not exists registros_creado_idx on public.registros (creado desc);
create index if not exists registros_geom_idx on public.registros using gist (geom);

-- Técnicos habilitados para validar
create table if not exists public.tecnicos (
  user_id uuid primary key references auth.users on delete cascade,
  nombre text
);

create or replace function public.es_tecnico() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.tecnicos where user_id = auth.uid());
$$;
grant execute on function public.es_tecnico() to anon, authenticated;

-- Permisos (Row Level Security)
alter table public.registros enable row level security;
alter table public.tecnicos enable row level security;

drop policy if exists "cualquiera registra" on public.registros;
create policy "cualquiera registra" on public.registros
  for insert to anon, authenticated
  with check (estado = 'pendiente' and revisor is null and revisado is null);

drop policy if exists "tecnicos leen todo" on public.registros;
create policy "tecnicos leen todo" on public.registros
  for select to authenticated using (public.es_tecnico());

drop policy if exists "tecnicos validan" on public.registros;
create policy "tecnicos validan" on public.registros
  for update to authenticated using (public.es_tecnico()) with check (public.es_tecnico());

-- Vista pública: las especies protegidas se muestran con la ubicación redondeada
-- (unos 10 km). El punto exacto solo lo leen los técnicos desde la tabla.
create or replace view public.registros_publicos as
select id, creado, fecha, especie, comun, grupo, origen, cat, flags, protegida,
       tipo, cantidad, eco, depto, estado, foto,
       case when protegida then null else nota end as nota,
       case when protegida then round(lat::numeric, 1)::double precision else lat end as lat,
       case when protegida then round(lon::numeric, 1)::double precision else lon end as lon,
       sonido
from public.registros
where estado <> 'rechazado';
grant select on public.registros_publicos to anon, authenticated;

-- Fotos de los registros (la app les quita los datos de ubicación antes de subirlas)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', true, 5242880, array['image/jpeg'])
on conflict (id) do nothing;

drop policy if exists "subir fotos de registros" on storage.objects;
create policy "subir fotos de registros" on storage.objects
  for insert to anon, authenticated with check (bucket_id = 'fotos');

-- Sonidos de los registros (cantos y llamadas, hasta 1 minuto)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('sonidos', 'sonidos', true, 10485760,
        array['audio/webm','audio/mp4','audio/ogg','audio/mpeg','audio/wav','audio/x-wav','audio/aac','audio/x-m4a'])
on conflict (id) do nothing;

drop policy if exists "subir sonidos de registros" on storage.objects;
create policy "subir sonidos de registros" on storage.objects
  for insert to anon, authenticated with check (bucket_id = 'sonidos');

-- Para habilitar a un técnico: que entre una vez a la app con su correo y después
-- correr esto con su correo:
-- insert into public.tecnicos (user_id, nombre)
-- select id, 'Nombre Apellido' from auth.users where email = 'correo@ejemplo.com';

-- Contador de visitas: cada apertura de la app (una vez por sesión del navegador) suma una visita.
-- "visitante" es un identificador al azar guardado en el navegador, sin datos personales.
create table if not exists public.visitas (
  id bigint generated always as identity primary key,
  creado timestamptz not null default now(),
  visitante uuid
);
alter table public.visitas enable row level security;

create or replace function public.sumar_visita(v uuid default null)
returns json language plpgsql security definer set search_path = public as $$
begin
  if v is not null then insert into public.visitas (visitante) values (v); end if;
  return json_build_object(
    'visitas', (select count(*) from public.visitas),
    'visitantes', (select count(distinct visitante) from public.visitas),
    'hoy', (select count(*) from public.visitas where creado >= date_trunc('day', now() at time zone 'America/Argentina/Buenos_Aires') at time zone 'America/Argentina/Buenos_Aires')
  );
end $$;
revoke all on function public.sumar_visita(uuid) from public;
grant execute on function public.sumar_visita(uuid) to anon, authenticated;

-- ============ Herramientas de la Dirección: recorridas e incidentes ============
-- Solo los técnicos y guardaparques habilitados (tabla tecnicos) pueden cargar y ver estos datos.
create table if not exists public.recorridas (
  id uuid primary key default gen_random_uuid(),
  creado timestamptz not null default now(),
  inicio timestamptz not null,
  fin timestamptz,
  km numeric(8,2),
  puntos integer,
  track jsonb,                -- [[lon, lat, segundos_unix], ...]
  area text,
  nota text check (char_length(nota) <= 1000),
  autor uuid default auth.uid()
);
create table if not exists public.incidentes (
  id uuid primary key default gen_random_uuid(),
  creado timestamptz not null default now(),
  fecha timestamptz not null,
  tipo text not null check (tipo in ('fuego','caza','pesca','tala','ganado','basura','camino','intrusion','fauna_herida','otro')),
  gravedad text not null default 'media' check (gravedad in ('baja','media','alta')),
  lat double precision not null check (lat between -90 and 90),
  lon double precision not null check (lon between -180 and 180),
  area text,
  eco text,
  nota text check (char_length(nota) <= 1000),
  foto text,
  recorrida uuid references public.recorridas on delete set null,
  estado text not null default 'abierto' check (estado in ('abierto','atendido')),
  autor uuid default auth.uid(),
  atendido_por uuid,
  atendido_en timestamptz
);
create index if not exists incidentes_fecha_idx on public.incidentes (fecha desc);
alter table public.recorridas enable row level security;
alter table public.incidentes enable row level security;

drop policy if exists "tecnicos recorridas" on public.recorridas;
create policy "tecnicos recorridas" on public.recorridas
  for all to authenticated using (public.es_tecnico()) with check (public.es_tecnico());
drop policy if exists "tecnicos incidentes" on public.incidentes;
create policy "tecnicos incidentes" on public.incidentes
  for all to authenticated using (public.es_tecnico()) with check (public.es_tecnico());

-- Fotos de incidentes: depósito privado, solo técnicos
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('incidentes', 'incidentes', false, 10485760, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
drop policy if exists "tecnicos suben fotos de incidentes" on storage.objects;
create policy "tecnicos suben fotos de incidentes" on storage.objects
  for insert to authenticated with check (bucket_id = 'incidentes' and public.es_tecnico());
drop policy if exists "tecnicos ven fotos de incidentes" on storage.objects;
create policy "tecnicos ven fotos de incidentes" on storage.objects
  for select to authenticated using (bucket_id = 'incidentes' and public.es_tecnico());

-- Monitoreo con protocolo (ciervo de los pantanos, yaguareté, invasoras, cámaras trampa)
create table if not exists public.monitoreos (
  id uuid primary key default gen_random_uuid(),
  creado timestamptz not null default now(),
  fecha timestamptz not null,
  protocolo text not null check (protocolo in ('ciervo','yaguarete','invasora','camara')),
  datos jsonb not null default '{}'::jsonb,
  lat double precision not null check (lat between -90 and 90),
  lon double precision not null check (lon between -180 and 180),
  area text,
  eco text,
  nota text check (char_length(nota) <= 1000),
  foto text,
  recorrida uuid references public.recorridas on delete set null,
  autor uuid default auth.uid()
);
create index if not exists monitoreos_fecha_idx on public.monitoreos (fecha desc);
alter table public.monitoreos enable row level security;
drop policy if exists "tecnicos monitoreos" on public.monitoreos;
create policy "tecnicos monitoreos" on public.monitoreos
  for all to authenticated using (public.es_tecnico()) with check (public.es_tecnico());

-- Avisos al celular: suscripciones Web Push del personal técnico
create table if not exists public.suscripciones (
  id uuid primary key default gen_random_uuid(),
  creado timestamptz not null default now(),
  user_id uuid not null default auth.uid(),
  endpoint text not null unique,
  p256dh text not null,
  auth text not null
);
alter table public.suscripciones enable row level security;
drop policy if exists "tecnicos sus suscripciones" on public.suscripciones;
create policy "tecnicos sus suscripciones" on public.suscripciones
  for all to authenticated
  using (user_id = auth.uid() and public.es_tecnico())
  with check (user_id = auth.uid() and public.es_tecnico());

-- ============================================================
-- Pedidos de rescate de fauna en la ciudad (cualquiera avisa; los técnicos ven y actualizan)
-- ============================================================
create table if not exists public.rescates (
  id uuid primary key default gen_random_uuid(),
  creado timestamptz not null default now(),
  lat double precision not null check (lat between -90 and 90),
  lon double precision not null check (lon between -180 and 180),
  lugar text check (char_length(lugar) <= 200),
  animal text check (char_length(animal) <= 120),
  situacion text not null check (situacion in ('herido','atrapado','en_peligro','cria','suelto','muerto','otro')),
  nota text check (char_length(nota) <= 1000),
  foto text check (char_length(foto) <= 200),
  contacto text check (char_length(contacto) <= 40),
  estado text not null default 'pendiente' check (estado in ('pendiente','en_camino','rescatado','no_encontrado','descartado')),
  atendido_por uuid,
  atendido_en timestamptz
);
create index if not exists rescates_creado_idx on public.rescates (creado desc);
alter table public.rescates enable row level security;
drop policy if exists "cualquiera pide un rescate" on public.rescates;
create policy "cualquiera pide un rescate" on public.rescates
  for insert to anon, authenticated
  with check (estado = 'pendiente' and atendido_por is null and atendido_en is null);
drop policy if exists "tecnicos ven rescates" on public.rescates;
create policy "tecnicos ven rescates" on public.rescates
  for select to authenticated using (public.es_tecnico());
drop policy if exists "tecnicos actualizan rescates" on public.rescates;
create policy "tecnicos actualizan rescates" on public.rescates
  for update to authenticated using (public.es_tecnico()) with check (public.es_tecnico());

-- Estado interno de los avisos automáticos (solo lo usa el proceso de GitHub con la clave de servicio)
create table if not exists public.estado_avisos (
  k text primary key,
  v jsonb not null default '{}'::jsonb
);
alter table public.estado_avisos enable row level security;
