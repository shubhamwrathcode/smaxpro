import Logo from '../assets/brand/bluemax-logo.svg';
import Mark from '../assets/brand/bluemax-mark.svg';

const WORDMARK_RATIO = 477 / 132;

/** Same wordmark as the website. Height sets the size; width follows the logo. */
export function Brand({ height = 36 }: { height?: number }) {
  return <Logo width={height * WORDMARK_RATIO} height={height} />;
}

export function BrandMark({ size = 40 }: { size?: number }) {
  return <Mark width={size} height={size} />;
}
