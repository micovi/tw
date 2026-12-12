# Village Simulator

[English](README.md) · [Toate scripturile](../../README.ro.md) · [Descarcă demo-ul](https://github.com/micovi/tw/releases/download/village-simulator-v1.0.0/village-simulator-demo.html)

Planifică un sat și compară variante de armată. La prima deschidere, simulatorul citește nivelurile clădirilor din satul curent. La redeschidere, încarcă ultimul profil salvat. Nu trimite ordine și nu modifică satul.

## Prima simulare

1. În **Clădiri**, ajustează nivelurile cu butoanele sau scrie o valoare. Rândurile blocate arată cerințele care lipsesc.
2. În **Unități**, introdu numărul de trupe. Vezi timpul de recrutare, prada și populația. Unitățile fără cerințele îndeplinite sunt excluse din totaluri.
3. În **Bonusuri**, modifică procentele și urmărește capacitatea fermei și timpii de recrutare.
4. În **Settings**, dă un nume profilului și salvează-l. **Duplică** folosește valorile salvate și păstrează intacte modificările nesalvate.
5. Schimbă profilul din taburile de sus. **Exportă** generează un cod pe care îl poți trimite altcuiva. După **Importă**, salvează simularea sub numele dorit.

Tabelul clădirilor arată costul ultimului nivel ales. Rezumatul adună toate nivelurile de la zero și toate unitățile eligibile, chiar dacă ai deja o parte dintre ele în sat. Dacă lipsesc prețuri, estimarea rămâne incompletă. Recrutarea se desfășoară în paralel, presupunând că ai resurse suficiente și nu apar pauze.

## Limba și profilurile

Simulatorul detectează limba jocului și folosește engleza când limba nu este disponibilă. Poți alege manual din **Settings → Limbă**. Profilurile se păstrează în browser, separat pentru fiecare cont și lume. Exportă-le înainte de a șterge datele site-ului. Codul conține numele profilului, nivelurile, trupele și bonusurile. Oricine primește codul le poate citi.

## Distribuție

[Versiunea publică](https://github.com/micovi/tw/releases/tag/village-simulator-v1.0.0) include scriptul JS, suma de control SHA-256 și un demo HTML independent. **Această versiune nu este aprobată pentru utilizare în joc.** Demo-ul folosește o lume fictivă, fără imaginile jocului.

În joc, scriptul citește trei configurații ale lumii și prețurile unităților prin interfața jocului. Păstrează datele numerice local până la o oră. Pictogramele provin din pagina jocului sau din serviciul său de imagini. Proiectul nu distribuie imaginile jocului, nu colectează telemetrie și nu încarcă scripturi externe.

Poți importa și coduri din [calculatorul original](https://media.innogamescdn.com/com_DS_HU/scripts/building-unit-calculator.js). Această implementare se dezvoltă separat.
