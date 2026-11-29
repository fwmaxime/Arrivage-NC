// Illustrations 3D des catégories (accueil, « Parcourir par catégorie »).
// Source : Fluent Emoji 3D de Microsoft (licence MIT, https://github.com/microsoft/fluentui-emoji),
// réduites en 160 px et intégrées à la page par esbuild (--loader:.webp=dataurl dans build.sh).
import hightech from "./cat3d/hightech.webp";
import gaming from "./cat3d/gaming.webp";
import telephonie from "./cat3d/telephonie.webp";
import mode from "./cat3d/mode.webp";
import sneakers from "./cat3d/sneakers.webp";
import maison from "./cat3d/maison.webp";
import auto from "./cat3d/auto.webp";
import bricolage from "./cat3d/bricolage.webp";
import alimentation from "./cat3d/alimentation.webp";
import beaute from "./cat3d/beaute.webp";
import sport from "./cat3d/sport.webp";
import nautisme from "./cat3d/nautisme.webp";
import electromenager from "./cat3d/electromenager.webp";
import loisirs from "./cat3d/loisirs.webp";
import restauration from "./cat3d/restauration.webp";

export const CAT_ART: Record<string, string> = {
  hightech, gaming, telephonie, mode, sneakers, maison, auto, bricolage,
  alimentation, beaute, sport, nautisme, electromenager, loisirs, restauration,
};
