-- 까모도로: 장애물 달리기 별 보상 (백로그 I-081)
-- Supabase 대시보드 > SQL Editor에 통째로 붙여 넣고 한 번 실행합니다.
-- pet-game.sql, admin.sql, pet-gift.sql, pet-snow.sql을 실행한 다음에 실행하세요. 여러 번 실행해도 결과가 같습니다.
-- 하는 일
--   돌봄 기록(pet_game_history)에 'bonus'(산책이 아닌 재료: 장애물 달리기에서 모은 별마다 하나) 종류를 받게 함.
--   'bonus'는 'walks'처럼 주운 재료(item)가 있어야 하고, 산책 횟수에는 세지 않습니다(앱이 셈).
-- 참고: 장애물 달리기의 별 조각은 'walks' 기록의 item = 'star'로 올라가므로 따로 바꿀 것이 없습니다.

-- 돌봄 기록 종류에 'bonus' 추가 --------------------------------------------
-- 앞 파일들이 만든 종류 검사를 찾아 바꿉니다.
do $$
declare
  old_check text;
begin
  for old_check in
    select conname from pg_constraint
    where conrelid = 'public.pet_game_history'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) like '%kind%walks%'
  loop
    execute format('alter table public.pet_game_history drop constraint %I', old_check);
  end loop;
end $$;

alter table public.pet_game_history
add constraint pet_game_history_kind_check check (
  (kind in ('walks', 'bonus') and item is not null and furniture is null and slot is null)
  or (kind = 'craft' and furniture is not null and item is null and slot is null)
  or (kind = 'place' and slot is not null and item is null)
  or (kind in ('pats', 'snacks', 'seen', 'gift', 'snow') and item is null and furniture is null and slot is null)
);
