import { useEffect, useRef, useState } from 'react';

type RollNumberProps = {
  value: number;
  /** 처음 화면에 들어올 때 굴리기 시작할 값. 없으면 0에서 시작한다 */
  from?: number;
  delay?: number;
  duration?: number;
  format?: (n: number) => string;
};

function reducedMotion(): boolean {
  return (
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * 숫자가 굴러가 맞춰지는 표시 (DESIGN-ticket §9). 화면에 들어올 때와 값이 바뀔 때 한 번 굴러간다.
 * 움직임 줄이기 설정에서는 바로 최종 값을 보여 준다. 화면 읽기 프로그램에는 최종 값만 읽힌다.
 */
export function RollNumber({
  value,
  from = 0,
  delay = 0,
  duration = 600,
  format = String,
}: RollNumberProps) {
  const [shown, setShown] = useState(() => (reducedMotion() ? value : from));
  // 지금 보이는 값. 값이 바뀌면 그 자리에서 이어 굴린다. 렌더 중에는 쓰지 않고 바꿀 때만 갱신한다
  const shownRef = useRef(shown);

  useEffect(() => {
    const show = (n: number) => {
      shownRef.current = n;
      setShown(n);
    };
    if (reducedMotion()) {
      show(value);
      return;
    }
    const origin = shownRef.current;
    if (origin === value) return;
    let frame = 0;
    let start: number | null = null;
    const step = (now: number) => {
      if (start === null) start = now + delay;
      const t = now < start ? 0 : Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      show(Math.round(origin + (value - origin) * eased));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, delay, duration]);

  return (
    <>
      <span aria-hidden="true">{format(shown)}</span>
      <span style={visuallyHidden}>{format(value)}</span>
    </>
  );
}

const visuallyHidden = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  clipPath: 'inset(50%)',
  whiteSpace: 'nowrap',
} as const;
