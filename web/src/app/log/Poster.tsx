import { posterUrl } from "@/shared/domain";

/**
 * 포스터 썸네일. 없으면 목업과 같은 회색 자리표시자를 쓴다.
 * next/image 대신 <img> 를 쓰는 이유는 TMDB 가 이미 적절한 크기(w342)로 내려주고,
 * 외부 도메인 최적화 설정을 들일 만큼 얻는 게 없기 때문이다.
 */
export function Poster({ path, alt }: { path: string | null; alt: string }) {
  const url = posterUrl(path);

  if (!url) {
    return (
      <span className="poster-thumb" aria-hidden="true">
        포스터
      </span>
    );
  }

  // eslint-disable-next-line @next/next/no-img-element
  return <img className="poster-thumb" src={url} alt={`${alt} 포스터`} loading="lazy" />;
}
