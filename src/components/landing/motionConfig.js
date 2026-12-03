export const LANDING_EASE = [0.22, 1, 0.36, 1];
export const VIEWPORT_ONCE = { once: true, amount: 0.15 };

export const staggerContainerVariant = {
  hidden: {},
  visible: (stagger = 0.08) => ({
    transition: {
      staggerChildren: stagger,
      delayChildren: 0.05,
    },
  }),
};

export const staggerItemVariant = {
  hidden: { opacity: 0, y: 18 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.55, ease: LANDING_EASE },
  },
};
