import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import en from "./en.json";

// Language registry: add a locale file, then set enabled: true.
export const languages = [
  { code: "en", label: "English", enabled: true },
  { code: "pl", label: "Polski", enabled: false },
  { code: "de", label: "Deutsch", enabled: false },
  { code: "fr", label: "Français", enabled: false },
  { code: "es", label: "Español", enabled: false },
  { code: "nb", label: "Norsk", enabled: false },
];

i18n.use(initReactI18next).init({
  lng: "en", fallbackLng: "en", resources: { en: { translation: en } },
  interpolation: { escapeValue: false },
});
export default i18n;
