# Skribo · regresja rejestracji, logowania i sesji

Uruchamiaj w katalogu głównym projektu po zatrzymaniu Next.js. Docker Desktop musi działać. Porty 3117–3119 muszą być wolne. Nie uruchamiaj tych zestawów równolegle. Testy automatyczne korzystają z lokalnej bazy skribo_test na porcie 5434. Skrypt startowy Dockera uruchamia również skribo_local. Nie usuwaj wolumenów.

## Pierwsze uruchomienie na Windowsie

Po rozpakowaniu paczki uruchom w PowerShell kolejno polecenia poniżej. Przy błędzie przerwij. Instalacja Playwright dotyczy jedynie podkatalogu tests/browser. Przeglądarka pobierana jest do pamięci podręcznej użytkownika.

```powershell
Set-Location C:\Users\pbili\skribo
node infra/postgres/start.mjs
node tests/setup-browser.mjs
node tests/regression.mjs
```

Przy kolejnych uruchomieniach wystarczy mieć włączoną bazę i wykonać ostatnie polecenie. Skrypt sprawdza Prisma, stosuje oczekujące migracje TEST, uruchamia ESLint, buduje aplikację i kolejno odpala testy walidacji, rejestracji, logowania, dodatkowe API i Chromium. Kończy pracę po błędzie zestawu. W obrębie nowych zestawów raportuje wszystkie nieudane przypadki. Nowe testy tworzą losowe dane i sprzątają po sobie w bloku finally. Wymuszone zamknięcie procesu może przerwać sprzątanie.

## Warianty

- Bez instalowania przeglądarki użyj `node tests/regression.mjs --api-only`.
- Po zbudowaniu aplikacji same dodatkowe API uruchomisz przez `node tests/edge-api.mjs`.
- Po zbudowaniu aplikacji uruchom `node tests/browser/flows.mjs chromium --show`, żeby obserwować testy.
- Opcja `--clipboard` dodaje test rzeczywistego wklejania w Chromium. Nadpisuje zawartość schowka testowym napisem z niewidocznym znakiem. Domyślnie wyłączona.
- Opcjonalnie doinstaluj inne silniki przez `node tests/browser/node_modules/playwright/cli.js install firefox webkit`. Wykonaj osobno `node tests/browser/flows.mjs firefox` i `node tests/browser/flows.mjs webkit`. Wyniki oceniaj oddzielnie. WebKit nie zastępuje testu na iPhonie.

## Dodatkowe przypadki

| Zestaw | Co jest sprawdzane |
| --- | --- |
| API 1–2 | Błędne typy i formaty danych, nicki 3 i 30 znaków oraz hasła Unicode 15 i 128 znaków |
| API 3–4 | Dwa równoczesne zgłoszenia i wspólny nick przy dwóch adresach. Jeden zapis w bazie |
| API 5 | Ponowienie tej samej rejestracji i potwierdzenie po 14 i 16 minutach przy zmianie daty tylko testowego rekordu |
| API 6–7 | Zmiana konta, ponowne wylogowanie, istotne spacje w haśle i wyzerowanie licznika prób |
| UI 1–3 | Dwie karty, podwójne kliknięcie, niezależne przełączniki i zmiana pierwszego hasła |
| UI 4–5 | Utrata odpowiedzi po zapisie oraz przerwane żądanie przed zapisem. Symulacja w Playwright |
| UI 6–9 | Cofanie po wylogowaniu, przerwane logowanie, symulacja braku cookie, obsługa bez JavaScriptu |
| UI 10–12 | Opóźniona informacja o nicku, szerokości 320, 360, 390, 768, 1024 i 1440 px, opcjonalny schowek |

## Ręcznie w Windowsie

Po automatach użyj `npm.cmd run dev` i http://localhost:3000 na własnym komputerze. Ten serwer korzysta domyślnie z bazy lokalnej. Użyj fikcyjnego konta i unikatowego hasła testowego. Podczas testów nie wysyłaj haseł, ciasteczek ani plików .env.

| ID | Krok | Wynik oczekiwany |
| --- | --- | --- |
| M01 | W Operze włącz fizyczny Caps Lock i wpisz literę w każdym z pól hasła | Ostrzeżenie widać przy aktywnym polu. Znika po wyłączeniu Caps Lock i kolejnym znaku |
| M02 | Wpisz Ad.min podczas rejestracji, potem podczas logowania | Tylko rejestracja oznacza nick jako zastrzeżony |
| M03 | Zmień nick na poprawny i użyj autouzupełniania hasła testowego | Podgląd obu pól pokazuje właściwe wartości. Formularz nie wysyła się przy przełączaniu |
| M04 | Przy powiększeniu 200% przejdź przez oba formularze klawiszami Tab i Shift+Tab | Fokus jest widoczny, żaden komunikat nie zakrywa pól ani przycisku |
| M05 | Załóż konto i zaloguj się w jednej z dwóch kart tego samego profilu | W obu kartach na stronie głównej pojawia się ten sam nick. Wylogowanie odświeża obie |
| M06 | Zaloguj się z opcją zapamiętania, całkowicie zamknij przeglądarkę i otwórz ponownie w tym samym profilu bez czyszczenia cookies | Konto pozostaje zalogowane |
| M07 | Zaloguj drugą sesję w prywatnym oknie, po czym wyloguj się w zwykłym | Po odświeżeniu prywatne okno nadal ma własną sesję |
| M08 | Po wylogowaniu użyj Wstecz, Dalej i F5 | Strona główna nie przywraca zalogowanego konta |
| M09 | Wklej adres z początkową spacją oraz wpisz poprawny alias z plusem | Spacja powoduje komunikat pod polem. Poprawny alias nie powoduje błędu |
| M10 | Spróbuj logowania nickiem i e-mailem tego samego konta z błędnym hasłem łącznie pięć razy, potem podaj poprawne dane | Szósta próba jest ograniczona. Po upływie 15 minut od pierwszej próby poprawne logowanie działa |

Przy błędzie podaj ID, przeglądarkę, kroki, oczekiwany i faktyczny rezultat oraz fragment logu bez danych logowania.
