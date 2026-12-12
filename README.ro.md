# Scripturi pentru Triburile

[English](README.md) · [Pagina scripturilor](https://micovi.github.io/tw/ro/) · [Versiuni](https://github.com/micovi/tw/releases)

O colecție independentă de instrumente pentru planificarea satelor în Triburile. Fiecare script are propriul cod, propriul ghid și versiuni separate.

| Script | Ce poți face | Limbi | Versiune |
| --- | --- | --- | --- |
| [Village Simulator](scripts/village-simulator/README.ro.md) | Compari nivelurile clădirilor, trupele, costurile și timpii de recrutare. Salvezi și duplici profiluri. | Română, English | [1.0.0](https://github.com/micovi/tw/releases/tag/village-simulator-v1.0.0) |

## Încearcă simulatorul

Copiază comanda jQuery pentru ultima versiune stabilă sau [alege o versiune fixă](https://micovi.github.io/tw/ro/#village-simulator).

```js
$.getScript("https://micovi.github.io/tw/village-simulator.js");
```

[Încearcă demo-ul în browser](https://micovi.github.io/tw/village-simulator-demo.html) · [Link direct la JavaScript](https://micovi.github.io/tw/village-simulator.js)

**[Descarcă demo-ul offline](https://github.com/micovi/tw/releases/download/village-simulator-v1.0.0/village-simulator-demo.html)** și deschide fișierul HTML în browser. Poți încerca toate taburile fără cont sau extensie. Datele sunt fictive, iar costurile și duratele au rol ilustrativ.

**Utilizarea în joc** — Această versiune nu are încă aprobare oficială. Verifică [regulamentul](https://www.triburile.ro/page/rules) și [biblioteca de scripturi](https://support.innogames.com/kb/TribalWars/en_DK/6023) pentru comunitatea ta înainte de utilizare. Fișierele de pe GitHub sunt publicate pentru evaluare și testare.

## Dezvoltare

Folosește Bun 1.4.4 în directorul principal.

```sh
bun install --frozen-lockfile
bun run check
bun run preview
```

Deschide adresa locală afișată în terminal. Comanda `bun run build village-simulator` generează în `dist/` un singur fișier JavaScript și suma sa de control SHA-256.

- `scripts/<nume>/` conține codul, stilurile, metadatele, testele și ghidul unui script.
- `shared/` conține componentele comune și tema vizuală.
- `tools/` conține comenzile pentru compilare și previzualizare.

Consultă [licențele componentelor externe](THIRD_PARTY_NOTICES.md). Triburile este un joc InnoGames. Acest proiect este independent de InnoGames.

## Publicarea pe GitHub Pages

Adaugă descrierile în engleză și română în `script.json`. Publică o versiune stabilă cu eticheta `<nume>-v<major>.<minor>.<patch>` și fișierele `<nume>.js`, `<nume>.js.sha256` și, opțional, `<nume>-demo.html`. Pagina verifică fișierele din Releases. Linkul direct urmărește cea mai mare versiune stabilă. Selectează o versiune în pagină pentru un link fix.
