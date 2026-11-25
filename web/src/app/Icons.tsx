// 선(stroke)으로만 그린 아이콘. 채움이 필요한 상태는 fill 을 accent 로 바꾼다.
// 색을 쓰지 않는 상태 구분 규칙(design.md)의 예외는 "눌림/선택" 뿐이고, 그건 accent 로 표시한다.

const base = {
  width: 22,
  height: 22,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

export function PlusIcon() {
  return (
    <svg {...base}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function CheckIcon() {
  return (
    <svg {...base}>
      <path d="M4 12.5l5.5 5.5L20 7" />
    </svg>
  );
}

/** 비어 있으면 선만, 채우면 안쪽이 accent 로 찬다. */
export function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg {...base} fill={filled ? "currentColor" : "none"}>
      <path d="M12 20.3l-1.45-1.32C5.4 14.36 2 11.28 2 7.5 2 4.42 4.42 2 7.5 2c1.74 0 3.41.81 4.5 2.09C13.09 2.81 14.76 2 16.5 2 19.58 2 22 4.42 22 7.5c0 3.78-3.4 6.86-8.55 11.48L12 20.3z" />
    </svg>
  );
}
