# Logowanie do Skribo

## Testy automatyczne

W głównym folderze projektu zatrzymaj serwer deweloperski. Uruchom Docker Desktop i wykonuj polecenia po kolei. Przy błędzie zatrzymaj się na tym kroku.

```powershell
node infra/postgres/start.mjs
node prisma/setup.mjs test
npm.cmd run lint
npm.cmd run build
node tests/registration.mjs
node tests/authentication.mjs
```

Test logowania uruchamia zbudowaną aplikację na porcie 3118 i korzysta z bazy skribo_test na porcie 5434. Tworzy własne losowe konto i usuwa je po teście.

## Kontrola w przeglądarce

Po pozytywnych testach wykonaj `node prisma/setup.mjs local` i `npm.cmd run dev`. Otwórz http://localhost:3000 i użyj konta testowego z lokalnej bazy. Nie używaj prawdziwego hasła.

1. Kliknij „Zaloguj się” i wyślij pusty formularz. Sprawdź komunikaty pod polami.
2. Wpisz nick i błędne hasło. Sprawdź przyciski „Pokaż” i „Ukryj”, ostrzeżenie Caps Lock oraz komunikat po wysłaniu. Dane nie powinny trafić do adresu strony.
3. Wpisz poprawne hasło. Po zalogowaniu odśwież stronę. Nick powinien pozostać widoczny.
4. Wyloguj się i odśwież stronę. Powinien pojawić się przycisk logowania.
5. Zaloguj się e-mailem z opcją „Zapamiętaj mnie”. Zamknij i ponownie uruchom przeglądarkę w zwykłym profilu z zachowaniem ciasteczek. Sprawdź, czy sesja jest aktywna.
6. Wyloguj się. Wykonaj pięć nieudanych prób na przemian nickiem i e-mailem tego samego konta. Kolejna próba powinna być ograniczona do końca 15-minutowego okna liczonego od pierwszej próby. Po upływie tego czasu poprawne dane powinny zadziałać.
