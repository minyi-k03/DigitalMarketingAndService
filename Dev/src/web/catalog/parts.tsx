import { difficultyLabel, type Tone } from './labels';
import { logoTone } from './logo-tone';
import type { CatalogItemPublicView } from './api';
import styles from './parts.module.css';

type LogoProps = {
  item: Pick<CatalogItemPublicView, 'name' | 'logoUrl'>;
  size?: 'md' | 'lg';
};

/** 로고 파일이 없으면 서비스 이름 첫 글자를 스티커 팔레트 타일로 표시한다 (로고 업로드 T11은 발표 범위에서 보류) */
export function Logo({ item, size = 'md' }: LogoProps) {
  const baseClass = size === 'lg' ? styles.logoLg : styles.logo;
  if (item.logoUrl) {
    return <img className={baseClass} src={item.logoUrl} alt="" />;
  }
  const toneClass = styles[`tone_${logoTone(item.name)}`] ?? '';
  return (
    <span className={`${baseClass} ${toneClass}`} aria-hidden="true">
      {item.name.charAt(0)}
    </span>
  );
}

export function DifficultyBadge({ level }: { level: CatalogItemPublicView['darkPatternLevel'] }) {
  const { text, tone } = difficultyLabel(level);
  return <span className={`${styles.badge} ${styles[tone]}`}>해지 난이도 {text}</span>;
}

export function Badge({ children, tone = 'plain' }: { children: string; tone?: Tone | 'plain' }) {
  return <span className={`${styles.badge} ${styles[tone]}`}>{children}</span>;
}

export { won } from '../ui/money';
