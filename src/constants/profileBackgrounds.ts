/**
 * Replace these files directly with the compressed profile background images:
 * assets/images/profile-backgrounds/background-1.jpg through background-6.jpg
 * Keep the filenames and JPG format so Metro can bundle them without runtime lookup.
 */
export const PROFILE_BACKGROUNDS = [
  {
    id: "background-1",
    label: "1",
    source: require("../../assets/images/profile-backgrounds/background-1.jpg"),
  },
  {
    id: "background-2",
    label: "2",
    source: require("../../assets/images/profile-backgrounds/background-2.jpg"),
  },
  {
    id: "background-3",
    label: "3",
    source: require("../../assets/images/profile-backgrounds/background-3.jpg"),
  },
  {
    id: "background-4",
    label: "4",
    source: require("../../assets/images/profile-backgrounds/background-4.jpg"),
  },
  {
    id: "background-5",
    label: "5",
    source: require("../../assets/images/profile-backgrounds/background-5.jpg"),
  },
  {
    id: "background-6",
    label: "6",
    source: require("../../assets/images/profile-backgrounds/background-6.jpg"),
  },
] as const;

export type ProfileBackgroundId = (typeof PROFILE_BACKGROUNDS)[number]["id"];
export const DEFAULT_PROFILE_BACKGROUND_ID: ProfileBackgroundId = "background-1";
export const DEFAULT_PROFILE_BACKGROUND = require("../../assets/images/mage-ml-1024x576.jpg");
export const getProfileBackgroundId = (id: string | null | undefined): ProfileBackgroundId =>
  PROFILE_BACKGROUNDS.find((background) => background.id === id)?.id ??
  DEFAULT_PROFILE_BACKGROUND_ID;
export const getProfileBackground = (id: string | null | undefined) =>
  PROFILE_BACKGROUNDS.find((background) => background.id === getProfileBackgroundId(id))?.source ??
  DEFAULT_PROFILE_BACKGROUND;
