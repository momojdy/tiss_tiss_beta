-- Coordinates are shared across all screen sizes. Integrate at 60 Hz, record at 30 Hz.
-- Substeps never exceed 11 units. Transfer the normal component of approaching velocities.
create or replace function practice_arena.flick(g practice_arena.matches,p int,dx int,dy int)
returns practice_arena.matches language plpgsql set search_path='' as $$
declare magnitude float8; travel float8; ticks int; x float8[];y float8[];vx float8[]:=array_fill(0::float8,array[6]);vy float8[]:=vx;
 r float8;d float8;nx float8;ny float8;imp float8;v float8;moving boolean;
 frames jsonb:='[]';scale float8:=(array[1,.85,.68,.5])[1+(g.round-1)/3];
 after_scale float8:=scale;first_alive bool;second_alive bool;before_board jsonb:=g.board;
begin
 if p is null or p not between 1 and 6 or (p-1)/3+1<>g.turn or g.board->(p-1)->>0 is null
   or dx is null or dy is null or abs(dx::bigint)>100 or abs(dy::bigint)>100 or dx*dx+dy*dy not between 100 and 10201
 then raise exception 'invalid shot';end if;
 for i in 1..6 loop
  x[i]:=(g.board->(i-1)->>0)::float8;y[i]:=(g.board->(i-1)->>1)::float8;
 end loop;
 -- Keep the vector direction, including diagonal rounding, but cap its power.
 magnitude:=sqrt(dx*dx+dy*dy);
 v:=least(100,magnitude);
 travel:=case when v<=25 then 1.6*v else 40+2.4*(v-25) end;
 -- Initial center spacing is 230. Leave clearance beyond the 40-unit collision diameter.
 if g.round=1 then travel:=travel*150/220; end if;
 -- Invert the discrete stopping distance n*speed - drag*n*(n-1)/2.
 ticks:=ceil((sqrt(1+8*travel/.17)-1)/2);
 r:=(travel/ticks + .17*(ticks-1)/2)/magnitude;
 vx[p]:=dx*r;vy[p]:=dy*r;
 for tick in 1..150 loop
  moving:=false;
  for i in 1..6 loop
   if x[i] is null then continue;end if;
   x[i]:=x[i]+vx[i];y[i]:=y[i]+vy[i];
  end loop;
  for pass in 1..3 loop
   for i in 1..5 loop
    if x[i] is null then continue;end if;
    for j in i+1..6 loop
     if x[j] is null then continue;end if;
     nx:=x[j]-x[i];ny:=y[j]-y[i];d:=sqrt(nx*nx+ny*ny);
     if d>=40 or d=0 then continue;end if;
     nx:=nx/d;ny:=ny/d;r:=(40-d)/2;
     x[i]:=x[i]-nx*r;x[j]:=x[j]+nx*r;y[i]:=y[i]-ny*r;y[j]:=y[j]+ny*r;
     imp:=.96*((vx[i]-vx[j])*nx+(vy[i]-vy[j])*ny);
     if imp>0 then
      vx[i]:=vx[i]-imp*nx;vy[i]:=vy[i]-imp*ny;
      vx[j]:=vx[j]+imp*nx;vy[j]:=vy[j]+imp*ny;
     end if;
    end loop;
   end loop;
  end loop;
  for i in 1..6 loop
   if x[i] is null then continue;end if;
   if abs(x[i]-150)>150*scale or abs(y[i]-200)>200*scale then x[i]:=null;y[i]:=null;continue;end if;
   v:=sqrt(vx[i]^2+vy[i]^2);
   if v>.17 then moving:=true;vx[i]:=vx[i]*(1-.17/v);vy[i]:=vy[i]*(1-.17/v);
   else vx[i]:=0;vy[i]:=0;end if;
  end loop;
  if tick%2=0 or not moving then
   select jsonb_agg(case when x[k] is not null then jsonb_build_array(round(x[k]::numeric,3),round(y[k]::numeric,3)) end order by k)
   into g.board from generate_series(1,6) k;
   frames:=frames||jsonb_build_array(g.board);
  end if;
  exit when not moving;
 end loop;
 -- Always settle the shot before evaluating a collapse.
 for stage in 1..2 loop
  if stage=2 then
   if g.round%3<>0 then exit;end if;
   after_scale:=(array[1,.85,.68,.5,0])[1+g.round/3];
   for i in 1..6 loop
    if (case when g.round=12 then (x[i]-150)^2+(y[i]-200)^2>16^2
       else abs(x[i]-150)>150*after_scale or abs(y[i]-200)>200*after_scale end) then
     x[i]:=null;g.board:=jsonb_set(g.board,array[(i-1)::text],'null');
    end if;
   end loop;
  end if;
  first_alive:=coalesce(x[1],x[2],x[3]) is not null;
  second_alive:=coalesce(x[4],x[5],x[6]) is not null;
  if not first_alive or not second_alive then
   g.winner:=case when first_alive then 1 when second_alive then 2 else 3-g.turn end;
   g.reason:=case when not(first_alive or second_alive) then 'both' when stage=1 then 'out' when g.round=12 then 'stand' else 'collapse' end;
   exit;
  end if;
 end loop;
 g.replay:=jsonb_build_object('start',before_board,'frames',frames,'scale',scale,'after',after_scale,'shot',g.round,'side',g.turn);
 g.history:=g.history||jsonb_build_array(jsonb_build_array(g.turn,p,dx,dy,g.board));
 g.phase:=case when g.winner is null then 'flight' else 'finished' end;
 g.deadline:=clock_timestamp()+interval '4 seconds';
 return g;
end $$;
