import React from 'react';

export const AnimatedBackground: React.FC = () => {
  return (
    <div
      className="fixed inset-0 pointer-events-none overflow-hidden z-0 transition-colors duration-300"
      style={{
        contain: 'strict',
        backgroundColor: 'var(--omran-bg, #F8FAFC)'
      }}
      aria-hidden="true"
    >
      {/* Dynamic Ambient Corner Washes tinted by Active Complex Accent */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: `
            radial-gradient(circle at 12% 10%, rgba(var(--omran-accent-rgb, 234, 88, 12), 0.08) 0%, transparent 42%),
            radial-gradient(circle at 88% 18%, rgba(var(--omran-accent-rgb, 234, 88, 12), 0.07) 0%, transparent 38%),
            radial-gradient(circle at 50% 95%, rgba(var(--omran-accent-rgb, 234, 88, 12), 0.05) 0%, transparent 46%)
          `
        }}
      />

      {/* Crisp Geometric Dot Pattern tinted by Active Complex Accent */}
      <div
        className="absolute inset-0 opacity-60 pointer-events-none"
        style={{
          backgroundImage:
            'radial-gradient(circle at 1.5px 1.5px, rgba(var(--omran-accent-rgb, 234, 88, 12), 0.08) 1.2px, transparent 0)',
          backgroundSize: '28px 28px'
        }}
      />
    </div>
  );
};
