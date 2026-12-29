-- Mirror of already-applied ledger entry; no new migration or execution here.
LOCK TABLE public.frenzies_tournaments, public.frenzies_tournament_entries, public.frenzies_tournament_matches IN SHARE ROW EXCLUSIVE MODE;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLE public.frenzies_player_stats, public.frenzies_tournaments, public.frenzies_tournament_entries, public.frenzies_tournament_matches FROM PUBLIC, anon, authenticated;
REVOKE SELECT ON TABLE public.frenzies_player_stats, public.frenzies_tournaments, public.frenzies_tournament_entries, public.frenzies_tournament_matches FROM anon;
REVOKE EXECUTE ON FUNCTION public.frenzies_record_match_result(uuid,boolean), public.frenzies_resolve_match(boolean), public.frenzies_offer_streak_shield(uuid), public.frenzies_buy_streak_shield(), public.frenzies_activate_streak_shield(), public.frenzies_activate_streak_shield(uuid), public.frenzies_join_tournament(text), public.frenzies_ensure_open_tournament(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.frenzies_record_match_result(uuid,boolean), public.frenzies_resolve_match(boolean), public.frenzies_offer_streak_shield(uuid), public.frenzies_buy_streak_shield(), public.frenzies_activate_streak_shield(), public.frenzies_activate_streak_shield(uuid), public.frenzies_join_tournament(text), public.frenzies_ensure_open_tournament(text) TO service_role;
ALTER TABLE public.frenzies_tournaments ALTER COLUMN capacity SET DEFAULT 32;
UPDATE public.frenzies_tournaments t SET capacity=32, updated_at=now()
WHERE t.status='open' AND t.capacity<>32
AND NOT EXISTS (SELECT 1 FROM public.frenzies_tournament_entries e WHERE e.tournament_id=t.id)
AND NOT EXISTS (SELECT 1 FROM public.frenzies_tournament_matches m WHERE m.tournament_id=t.id);
COMMENT ON FUNCTION public.frenzies_record_match_result(uuid,boolean) IS 'Legacy unsafe outcome interface: client execution revoked for Frenzies flow review. Replace with authoritative match-ID settlement before release.';
COMMENT ON FUNCTION public.frenzies_join_tournament(text) IS 'Legacy registration without financial verification: client execution revoked. Preview is memory-only; paid release requires an atomic authorized entry/ledger contract.';
