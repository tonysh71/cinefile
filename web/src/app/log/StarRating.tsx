"use client";

/** 읽기 전용 별 표시. 채움은 width 비율로 그려 0.5 단위를 표현한다. */
export function Stars({ value }: { value: number }) {
  return (
    <span className="stars" aria-label={`별점 ${value}점`}>
      {[1, 2, 3, 4, 5].map((position) => (
        <span className="star" key={position}>
          ★
          <span
            className="fill"
            style={{ width: `${Math.max(0, Math.min(1, value - (position - 1))) * 100}%` }}
            aria-hidden="true"
          >
            ★
          </span>
        </span>
      ))}
    </span>
  );
}

// FR31 — 0.5점 단위 0.5~5.0점.
// 별 하나를 좌/우 두 개의 버튼으로 덮어, 왼쪽을 누르면 반 칸, 오른쪽을 누르면 한 칸이 된다.
export function StarRating({
  value,
  onChange,
}: {
  value: number;
  onChange: (next: number) => void;
}) {
  return (
    <div className="rating-row">
      <div className="stars" role="group" aria-label="별점">
        {[1, 2, 3, 4, 5].map((position) => {
          const filledRatio = Math.max(0, Math.min(1, value - (position - 1)));
          return (
            <span className="star" key={position}>
              ★
              <span className="fill" style={{ width: `${filledRatio * 100}%` }} aria-hidden="true">
                ★
              </span>
              <button
                type="button"
                className="half"
                aria-label={`${position - 0.5}점`}
                onClick={() => onChange(position - 0.5)}
              />
              <button
                type="button"
                className="whole"
                aria-label={`${position}점`}
                onClick={() => onChange(position)}
              />
            </span>
          );
        })}
      </div>
      <span className="rating-value">
        {value.toFixed(1)} <small>/ 5.0</small>
      </span>
    </div>
  );
}
