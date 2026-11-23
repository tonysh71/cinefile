-- 골격 확인용 시드 영화 10편
--
-- 개봉일은 대략적인 값이다. TMDB·KOBIS 연동 슬라이스에서 실제 데이터로 교체한다.
-- 포스터는 아직 비워 둔다 (외부 이미지 연동 전).
-- 여러 번 실행해도 중복되지 않도록 제목+감독이 같으면 넣지 않는다.

insert into public.movies (title, director, release_date)
select v.title, v.director, v.release_date
from (values
    ('기생충',        '봉준호', date '2019-05-30'),
    ('살인의 추억',   '봉준호', date '2003-04-25'),
    ('마더',          '봉준호', date '2009-05-28'),
    ('괴물',          '봉준호', date '2006-07-27'),
    ('올드보이',      '박찬욱', date '2003-11-21'),
    ('아가씨',        '박찬욱', date '2016-06-01'),
    ('헤어질 결심',   '박찬욱', date '2022-06-29'),
    ('버닝',          '이창동', date '2018-05-17'),
    ('시',            '이창동', date '2010-05-13'),
    ('밀양',          '이창동', date '2007-05-17')
) as v (title, director, release_date)
where not exists (
    select 1 from public.movies m
    where m.title = v.title and m.director = v.director
);
