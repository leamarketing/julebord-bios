-- Julebord Bios: påmeldingsfrist og maks 60 deltakere (Geir 9.12.2026).
-- Frist: mandag 14.12.2026 kl. 14.00 norsk tid. Maks 60 personer (summen av "antall").
-- Kjøres først når siden i denne grenen er slått sammen.

create or replace function public.julebord_bios_status()
returns json language sql security definer set search_path to 'public' as $$
  select json_build_object(
    'igjen', greatest(0, 60 - coalesce((select sum(antall) from julebord_bios),0))::int,
    'stengt', now() >= timestamptz '2026-12-14 14:00:00+01');
$$;
grant execute on function public.julebord_bios_status() to anon, authenticated;

create or replace function public.julebord_bios_meld_pa(p_navn text, p_telefon text, p_epost text, p_tilhorighet text, p_antall integer, p_hilsen text)
returns json language plpgsql security definer set search_path to 'public' as $$
declare v_tlf text; v_id bigint; v_brukt int; v_igjen int;
begin
  if now() >= timestamptz '2026-12-14 14:00:00+01' then return json_build_object('ok',false,'feil','stengt'); end if;
  v_tlf := regexp_replace(coalesce(p_telefon,''), '[^0-9+]', '', 'g');
  if char_length(trim(coalesce(p_navn,''))) < 2 then return json_build_object('ok',false,'feil','navn'); end if;
  if char_length(v_tlf) < 8 or char_length(v_tlf) > 20 then return json_build_object('ok',false,'feil','telefon'); end if;
  if p_antall is null or p_antall < 1 or p_antall > 20 then return json_build_object('ok',false,'feil','antall'); end if;
  perform pg_advisory_xact_lock(60120914);
  select coalesce(sum(antall),0) into v_brukt from julebord_bios;
  v_igjen := greatest(0, 60 - v_brukt);
  if p_antall > v_igjen then return json_build_object('ok',false,'feil','full','igjen',v_igjen); end if;
  insert into julebord_bios (navn, telefon, epost, tilhorighet, antall, hilsen)
  values (left(trim(p_navn),120), v_tlf, nullif(left(trim(coalesce(p_epost,'')),160),''),
          nullif(left(trim(coalesce(p_tilhorighet,'')),120),''), p_antall, nullif(left(trim(coalesce(p_hilsen,'')),500),''))
  on conflict (telefon) do nothing
  returning id into v_id;
  if v_id is null then return json_build_object('ok',false,'feil','finnes'); end if;
  return json_build_object('ok',true);
end $$;
