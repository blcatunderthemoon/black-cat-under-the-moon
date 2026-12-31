import { UiHomeIcon } from './UiIcons.js';

export default function MoonHomeBack({ className = '' }) {
  return (
    <a href="/" className={`moon-home-back${className ? ` ${className}` : ''}`} aria-label="返回主頁">
      <UiHomeIcon size={14} />
      返回
    </a>
  );
}
