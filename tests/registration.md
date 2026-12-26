# Rejestracja Skribo

Ta aktualizacja zakłada gałąź feature/user-registration z formularzem, skryptem startowym Docker i pierwszą migracją kont. Pliki rozpakuj w katalogu z package.json. Nie trzeba instalować dodatkowych paczek. Zatrzymaj wcześniej serwer Next.js.

## Sprawdzenie na Windows

W PowerShell uruchamiaj polecenia po kolei i zatrzymaj się przy pierwszym błędzie.

```powershell
node infra/postgres/start.mjs
node prisma/setup.mjs test
npm.cmd run lint
npm.cmd run build
node tests/registration.mjs
node prisma/setup.mjs local
npm.cmd run dev
```

Skrypt testowy korzysta z osobnej bazy skribo_test i portu 3117. Zwykła aplikacja korzysta z bazy skribo_local. Migracja dodaje opcjonalną kolumnę registration_key oraz indeks unikalny. Nie usuwaj wolumenów i nie resetuj bazy.

Otwórz http://localhost:3000/rejestracja w nowej karcie. Używaj fikcyjnych danych i osobnego hasła testowego. Rejestracja przez adres sieciowy jest wyłączona. Lokalny test nie wysyła wiadomości e-mail.

## Regresja manualna

1. Wyślij pusty formularz. Każde pole powinno pokazać własny błąd.
2. Wpisz nowy nick. Odczekaj chwilę. Sprawdź dostępność i zmień wielkość liter przy zajętym nicku.
3. Sprawdź spacje w e-mailu, 14 i 15 znaków hasła, różne potwierdzenie i oba przyciski podglądu.
4. Włącz Caps Lock i naciśnij klawisz w polu hasła. Po opuszczeniu pola ostrzeżenie znika. Ocena siły jest orientacyjna, nie jest dodatkowym warunkiem rejestracji.
5. Zarejestruj konto i sprawdź powitanie. Powtórzenie z innym nickiem i tym samym e-mailem powinno pokazać błąd pod e-mailem.
6. W prywatnym oknie otwórz /rejestracja/gotowe. Bez potwierdzenia strona wraca do formularza.
7. Zasymuluj w przeglądarce tryb offline po wypełnieniu formularza. Wyślij dane. Przywróć sieć i wybierz „Sprawdź i ponów” bez edycji pól. Oczekiwany wynik to jedno konto.

## Granice wersji lokalnej

Aplikacja z JavaScriptem sprawdza wynik zgłoszenia przez 15 minut od utworzenia konta. W pamięci karty sesji pozostaje tymczasowy identyfikator oczekującej próby. Formularz bez JavaScriptu obsługuje zwykły POST i przekierowanie z krótkotrwałym potwierdzeniem w cookie. Nie ma podglądu dostępności, oceny siły, wykrywania Caps Lock ani automatycznego sprawdzania wyniku po utracie odpowiedzi. Samo utworzenie konta nie loguje użytkownika. Przed publicznym wdrożeniem pozostają m.in. weryfikacja adresu e-mail i ograniczanie nadużyć.
