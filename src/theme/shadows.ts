export const SHADOWS_DARK = {
  card: {
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: {
      width: 0,
      height: 2,
    },
    elevation: 3,
  },

  modal: {
    shadowColor: "#000",
    shadowOpacity: 0.4,
    shadowRadius: 16,
    shadowOffset: {
      width: 0,
      height: 4,
    },
    elevation: 8,
  },
};

export const SHADOWS_LIGHT = {
  card: {
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 8,
    shadowOffset: {
      width: 0,
      height: 2,
    },
    elevation: 3,
  },

  modal: {
    shadowColor: "#000",
    shadowOpacity: 0.18,
    shadowRadius: 16,
    shadowOffset: {
      width: 0,
      height: 4,
    },
    elevation: 8,
  },
};

export const SHADOWS = SHADOWS_LIGHT;

export type ShadowScheme = "dark" | "light";

/** Select scheme-aware shadows; omitted schemes retain the legacy light default. */
export const getSchemeShadows = (scheme?: ShadowScheme) =>
  scheme === "dark" ? SHADOWS_DARK : scheme === "light" ? SHADOWS_LIGHT : SHADOWS;
