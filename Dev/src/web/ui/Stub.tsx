import type { CSSProperties } from 'react';
import { RollNumber } from './RollNumber';
import styles from './ticket.module.css';

type StubProps = {
  label: string;
  /** 숫자 글꼴로 크게 쓸지 */
  numeral: boolean;
  caption?: string;
  /**
   * 화면에 들어올 때 `D-n`의 숫자를 (n+6)에서 굴려 맞출지. 저절로 일어나는 장면은 화면당 하나라서
   * 내 체험 목록에서만 켠다 (DESIGN-ticket §9). 꺼져 있어도 값이 바뀌면 굴러서 바뀐다.
   */
  rollIn?: boolean;
  /** 목록에서 카드마다 굴리기를 조금씩 늦춘다 */
  rollDelay?: number;
  /** 숫자 뒤 한글 단위(예: 14일의 '일') */
  unit?: string;
};

/** 티켓 오른쪽 스텁의 내용 */
export function Stub({ label, numeral, caption, rollIn = false, rollDelay = 0, unit }: StubProps) {
  const dMatch = numeral ? /^D-(\d+)$/.exec(label) : null;
  const plainNumber = numeral && /^\d+$/.test(label) ? Number(label) : null;
  const days = dMatch ? Number(dMatch[1]) : 0;

  // 숫자가 스텁 폭에 들어가도록 글자 수를 CSS에 넘긴다 (단위 글자는 작아서 1자로 친다)
  const chars = { '--chars': label.length + (unit ? 1 : 0) } as CSSProperties;

  return (
    <div className={styles.stub}>
      <div
        className={numeral ? styles.numeral : styles.stubLabel}
        style={numeral ? chars : undefined}
      >
        {dMatch ? (
          <>
            D-
            <RollNumber value={days} from={rollIn ? days + 6 : days} delay={rollDelay} />
          </>
        ) : plainNumber !== null ? (
          plainNumber
        ) : (
          label
        )}
        {unit ? <small className={styles.unit}>{unit}</small> : null}
      </div>
      {caption ? <div className={styles.caption}>{caption}</div> : null}
    </div>
  );
}
