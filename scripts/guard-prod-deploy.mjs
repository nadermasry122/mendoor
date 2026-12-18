/* ══════════════════════════════════════════════════════════════
   Schutz vor versehentlichen Produktions-Deploys

   Arbeitsregel dieses Projekts: Neue Änderungen gehen zuerst nach
   `mendoor-testing`. `mendoor1` (Produktion) bleibt unverändert,
   bis ein Stand bewusst freigegeben wird.

   `npm run deploy` zeigt deshalb auf den Test-Worker. Wer wirklich
   produktiv deployen will, muss das ausdrücklich sagen:

       CONFIRM_PROD_DEPLOY=1 npm run deploy:prod

   Das Skript beendet sich sonst mit Exit-Code 1 und erklärt, warum.
   ══════════════════════════════════════════════════════════════ */

const CONFIRM = process.env.CONFIRM_PROD_DEPLOY;
const PROD_WORKER = 'mendoor1';

if (CONFIRM === '1') {
  console.log(`\n⚠️  Produktions-Deploy nach ${PROD_WORKER} bestätigt (CONFIRM_PROD_DEPLOY=1).\n`);
  process.exit(0);
}

console.error(`
──────────────────────────────────────────────────────────────
  Halt: Das wäre ein Deploy nach PRODUKTION (${PROD_WORKER}).
──────────────────────────────────────────────────────────────

  Aktuelle Regel: alle Änderungen laufen zuerst auf dem Test-Worker.

      npm run deploy            → mendoor-testing  (Standard)
      npm run deploy:testing    → mendoor-testing

  Produktion nur bewusst und abgestimmt:

      CONFIRM_PROD_DEPLOY=1 npm run deploy:prod
──────────────────────────────────────────────────────────────
`);
process.exit(1);
