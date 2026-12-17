import fs from "fs";

// Reinietta app-src/template.html dentro il bundle JacopsPT.html.
// Il template vive nel bundle come stringa JSON: "</" va scritto "</",
// altrimenti il tag <script> si chiude a meta' e l'app non parte.

const APP = "/home/user/training-app/JacopsPT.html";
const TPL = "/home/user/training-app/app-src/template.html";

const orig = fs.readFileSync(APP, "utf8");
const tpl = fs.readFileSync(TPL, "utf8");

const re = /(<script type="__bundler\/template">)([\s\S]*?)(<\/script>)/;
if (!re.test(orig)) { console.error("✗ template non trovato nel bundle"); process.exit(1); }

const enc = JSON.stringify(tpl).replace(/<\//g, "<\\u002F");
if (enc.includes("</script>")) { console.error("✗ la codifica contiene </script>"); process.exit(1); }

const nuovo = orig.replace(re, (_, a, __, c) => a + "\n" + enc + "\n" + c);
const verifica = JSON.parse(nuovo.match(re)[2]);
if (verifica !== tpl) { console.error("✗ il template riletto non coincide"); process.exit(1); }

fs.writeFileSync(APP, nuovo);
console.log("✓ bundle aggiornato —", nuovo.length, "caratteri");
