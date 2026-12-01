#!/bin/bash
# Version « Premium » du site de test : bash sources/premium.sh
# Prend la page déjà construite (demo-x7q4/index.html, voir build.sh) et y ajoute
# la couche de design src/premium.css + la police Fraunces. Aucun npm install nécessaire.
# Résultat : demo-x7q4/premium/ (site de test, noindex, jamais en stand-by).
set -e
cd "$(dirname "$0")/.."
SRC="${1:-demo-x7q4/index.html}"
OUT_DIR="${2:-demo-x7q4/premium}"
mkdir -p "$OUT_DIR"
SRC="$SRC" OUT_DIR="$OUT_DIR" node -e '
const fs = require("fs");
let html = fs.readFileSync(process.env.SRC, "utf8");
const css = fs.readFileSync("sources/src/premium.css", "utf8");
const font = `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght,SOFT@0,9..144,400..700,0..100;1,9..144,400..700,0..100&display=swap" media="print" onload="this.media=\x27all\x27">`;
if (!html.includes("</head>")) throw new Error("</head> introuvable dans " + process.env.SRC);
html = html.replace("</head>", `${font}\n<style id="premium">${css}</style>\n</head>`);
html = html.replace(/<meta name="apple-mobile-web-app-title" content="[^"]*">/, `<meta name="apple-mobile-web-app-title" content="ARRIVAGE (premium)">`);
fs.writeFileSync(process.env.OUT_DIR + "/index.html", html);
console.log("OK", process.env.OUT_DIR + "/index.html", html.length, "octets");
'
DIR="$(dirname "$SRC")"
cp "$DIR/sw.js" "$OUT_DIR/sw.js"
cp "$DIR/version.json" "$OUT_DIR/version.json"
sed 's/ARRIVAGE (test)/ARRIVAGE (premium)/g' "$DIR/manifest.webmanifest" > "$OUT_DIR/manifest.webmanifest"
