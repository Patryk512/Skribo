# Skribo · wyniki testów kont

Wykonano na odtworzonej kopii aplikacji w środowisku Linux z Node 24.24.0, Next.js 16.5.3, Playwright 1.66.1, Chromium 158.0.8127.0 i tymczasowym PostgreSQL. Aplikację uruchamiano po kompilacji produkcyjnej. Dane kont były syntetyczne. Testy widoku mobilnego zmieniały szerokość okna przeglądarki.

## Co wykryto

1. Po zalogowaniu druga otwarta karta strony głównej nie odświeżała nicku aż do powrotu do karty. Po odczycie sesji aplikacja wysyła teraz sygnał przez zdarzenie storage. Wartość zawiera wyłącznie czas zdarzenia. Weryfikacja dwóch kart przeszła.
2. Przy lokalnej strefie Europe/Warsaw świeże konto miało w bazie wiek około 3600 sekund. W starszej implementacji odczyt daty w aplikacji potrafił też przedłużyć dostępność potwierdzenia. Po zmianie połączenia Prisma na UTC i porównaniu dat w PostgreSQL nowe konto zwróciło prawidłowy wynik. Przy wieku 14 minut potwierdzenie było dostępne, przy 16 minutach wygasło. Wykonano osobne próby ze strefami Europe/Warsaw, UTC i America/New_York. Nie korygowano historycznych dat.

Dwa początkowe błędy testów dotyczyły konfiguracji. Scenariusz bez JS oczekiwał na uruchomienie Reacta, a symulacja braku cookie pozostawiała je w kontekście Playwright. Po poprawie testów oba scenariusze przeszły.

## Końcowy przebieg

Migracje TEST, porównanie schematu, ESLint, TypeScript i build przeszły. Po testach potwierdzono brak rekordów w tabelach użytkowników, profili, sesji i limitów logowania w pustej na starcie bazie. Poniżej wybrane linie z końcowego przebiegu.

```text
PASS skribo_test — migracje i schemat
PASS bledneTypy
PASS graniceRejestracji
PASS dwaRownoczesneZapisy
PASS tenSamNickRozneAdresy
PASS ponowieniePotwierdzenia
PASS zmianaKontaIWylogowanie
PASS poprawneLogowanieZerujeLicznik
Wynik: 7 / 7
PASS sprzątanie kont TEST
PASS nick i ukryte znaki
PASS format adresu i alias e-mail
PASS długość hasła w Unicode, symbole, spacje i potwierdzenie
PASS zastrzeżone nicki, logowanie i odnawianie limitu
PASS niedozwolone znaki i walidacja nowych haseł
PASS walidacja i potwierdzenie hasła
PASS formularz HTML, sukces i duplikat bez danych w adresie
PASS dostępność nicku i odzyskanie potwierdzenia
PASS zastrzeżone nicki i limit 30 sprawdzeń na minutę
PASS konto, profil, rola USER, hash, duplikaty i wycofanie zapisu
PASS polskie litery, wielkość liter, normalizacja i odrębny nick bez ogonka
PASS walidacja e-maila i nicku w API oraz formularzu HTML
PASS błędne dane, brak sesji i obcy origin
PASS nick, e-mail, rotacja, hash sesji, 12 godzin i 30 dni
PASS unieważnienie, niezależne sesje i wygaśnięcie
PASS wspólny limit prób i odblokowanie
PASS dwieKarty
PASS dwaKlikniecia
PASS haslaIPodglad
PASS utrataOdpowiedzi
PASS brakSieciIPonowienie
PASS cofaniePoWylogowaniu
PASS awariaLogowania
PASS brakCookies
PASS bezJS
PASS opoznionaOdpowiedz
PASS rozmiary
PASS schowek
Wynik: 12 / 12
PASS sprzątanie kont TEST
```

Dodatkowe scenariusze API przeszły w liczbie 7/7. Chromium przeszło 12/12 z opcjonalnym testem schowka. Domyślne wykonanie na komputerze użytkownika obejmuje 11 scenariuszy UI, żeby nie nadpisywać schowka.

## Zakres do potwierdzenia

Nie testowano Windows, Opery, Firefoksa, WebKit ani fizycznego telefonu. Nie sprawdzono pobrania paczek npm na Windows. W środowisku testowym użyto już dostępnych zależności, bo próba instalacji offline nie znalazła archiwum Playwright w pamięci podręcznej. Zestaw nie zastępuje testów wydajności ani przeglądu przed wdrożeniem publicznym.
