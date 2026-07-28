/**
 * 设计令牌（Design Tokens）
 * 复刻竞品统一的视觉体系：品牌色、语义色、圆角、间距、阴影。
 * Web（Tailwind 主题）与未来移动 App（React Native / Expo）共享同一套，
 * 保证多端体验一致、零设计漂移。
 */
export const tokens = {
  color: {
    brand: {
      50: '#eef6ff',
      100: '#d9eaff',
      200: '#bcd9ff',
      300: '#8ec0ff',
      400: '#599cff',
      500: '#2f7bff', // 主品牌色（科技蓝）
      600: '#1f63e6',
      700: '#1a4fbb',
      800: '#1a449b',
      900: '#1b3c7d',
    },
    accent: {
      400: '#22d3a6', // 青绿强调（数据/交付）
      500: '#10b890',
      600: '#0c9477',
    },
    warn: '#f59e0b',
    danger: '#ef4444',
    success: '#22c55e',
    ink: {
      900: '#0b1220',
      700: '#334155',
      500: '#64748b',
      300: '#cbd5e1',
      100: '#f1f5f9',
      50: '#f8fafc',
    },
    surface: '#ffffff',
    bg: '#f6f8fc',
  },
  radius: {
    sm: '8px',
    md: '12px',
    lg: '16px',
    xl: '24px',
    full: '9999px',
  },
  space: {
    1: '4px',
    2: '8px',
    3: '12px',
    4: '16px',
    5: '24px',
    6: '32px',
    7: '48px',
    8: '64px',
  },
  shadow: {
    card: '0 1px 3px rgba(15,23,42,.08), 0 8px 24px rgba(15,23,42,.06)',
    pop: '0 12px 40px rgba(15,23,42,.16)',
  },
  font: {
    sans: "'Inter','PingFang SC','Microsoft YaHei',system-ui,sans-serif",
  },
} as const;

export type DesignTokens = typeof tokens;
