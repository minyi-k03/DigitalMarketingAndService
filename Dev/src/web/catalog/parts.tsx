import { difficultyLabel, type Tone } from './labels';
import { monogramOf } from './monogram';
import type { CatalogItemPublicView } from './api';
import ticket from '../ui/ticket.module.css';
import styles from './parts.module.css';

type LogoProps = {
  item: Pick<CatalogItemPublicView, 'name' | 'logoUrl'>;
  size?: 'md' | 'lg';
  /** 게시 중단 항목처럼 흐리게 보일 때 */
  muted?: boolean;
};

/**
 * 로고 파일이 없으면 서비스 이름 첫 글자를 모노그램 타일로 표시한다(로고 업로드 T11은 발표 범위에서 보류).
 * 서비스마다 색을 달리 칠하지 않는다 (DESIGN-ticket §7 모노그램).
 */
export function Logo({ item, size = 'md', muted = false }: LogoProps) {
  const className = `${size === 'lg' ? styles.logoLg : styles.logo} ${muted ? styles.muted : ''}`;
  if (item.logoUrl) {
    return <img className={className} src={item.logoUrl} alt="" />;
  }
  return (
    <span className={className} aria-hidden="true">
      {monogramOf(item.name)}
    </span>
  );
}

const FILLED: Record<CatalogItemPublicView['darkPatternLevel'], number> = {
  LOW: 1,
  MEDIUM: 2,
  HIGH: 3,
};

/** 해지 난이도. 막대 3칸과 글자(상·중·하)를 함께 쓴다. 색만으로 구분하지 않는다 */
export function DifficultyBadge({ level }: { level: CatalogItemPublicView['darkPatternLevel'] }) {
  const { text } = difficultyLabel(level);
  const filled = FILLED[level];
  return (
    <span className={`${styles.diff} ${level === 'HIGH' ? styles.hard : ''}`}>
      <span className={styles.bars} aria-hidden="true">
        {[1, 2, 3].map((n) => (
          <i key={n} className={n <= filled ? styles.filled : undefined} />
        ))}
      </span>
      해지 난이도 {text}
    </span>
  );
}

/** 상태·분야 태그. 사용자의 응답이 필요한 상태만 경보 테두리를 쓴다 */
export function Badge({ children, tone = 'plain' }: { children: string; tone?: Tone | 'plain' }) {
  const toneClass = tone === 'warn' || tone === 'bad' ? ticket.tagAlarm : '';
  return <span className={`${ticket.tag} ${toneClass}`}>{children}</span>;
}

export { won } from '../ui/money';
