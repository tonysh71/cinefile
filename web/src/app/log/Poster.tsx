import { posterUrl, type PosterSize } from "@/shared/domain";

/**
 * 포스터 썸네일. 없으면 목업과 같은 회색 자리표시자를 쓴다.
 * next/image 대신 <img> 를 쓰는 이유는 TMDB 가 이미 적절한 크기로 내려주고,
 * 외부 도메인 최적화 설정을 들일 만큼 얻는 게 없기 때문이다.
 */
export function Poster({
  path,
  alt,
  /** 달력처럼 다른 모양으로 쓰는 곳이 있어 클래스를 바꿀 수 있게 열어 둔다. */
  className = "poster-thumb",
  size = "w342",
}: {
  path: string | null;
  alt: string;
  className?: string;
  size?: PosterSize;
}) {
  const url = posterUrl(path, size);

  if (!url) {
    return (
      <span className={className} aria-hidden="true">
        포스터
      </span>
    );
  }

  // eslint-disable-next-line @next/next/no-img-element
  return <img className={className} src={url} alt={`${alt} 포스터`} loading="lazy" />;
}
