create or replace function practice_arena.kw_start(g practice_arena.matches,stage text,sd boolean)
returns practice_arena.matches language plpgsql set search_path='' as $$
declare b jsonb:=g.board; p int; lane int; layout jsonb; n int:=case when sd then 2 else 1 end;
begin
 if stage='place' then
  b:='{"paths":[[-1],[-1]],"bombs":[[],[]],"hits":[0,0],"lead":[0,0],"used":[0,0],"event":null}';
 end if;
 b:=b||jsonb_build_object('stage',stage,'sd',sd);
 g.phase:='pick';g.picks:='{NULL,NULL}';
 if g.bot then
  -- Commit using only the computer's own position, before the player's input.
  if stage='place' then
   select jsonb_agg(tile) into layout from
     ((select tile from generate_series(0,17) tile order by random() limit n)
      union all (select tile from generate_series(18,35) tile order by random() limit 3+n)) q;
   b:=jsonb_set(b,'{bombs,1}',layout);g.picks[2]:=1;
  elsif stage='parity' then g.picks[2]:=1+floor(random()*4)::int;
  else
   p:=(b#>>'{paths,1,-1}')::int;
   lane:=case when p=-1 then floor(random()*6)::int else greatest(0,least(5,p%6+floor(random()*3)::int-1)) end;
   g.picks[2]:=case when p=-1 then lane else (p/6+1)*6+lane end;
  end if;
 end if;
 g.board:=b;
 g.deadline:=clock_timestamp()+interval '25 seconds';
 return g;
end $$;
