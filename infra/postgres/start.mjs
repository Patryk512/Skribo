// Uruchomienie lokalnych baz Skribo. Nie wymaga dodatkowych pakietów npm.
import { randomBytes } from 'node:crypto';
import { existsSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

process.chdir(import.meta.dirname);
const env = { ...process.env };
for (const name of ['SKRIBO_LOCAL_PASSWORD', 'SKRIBO_TEST_PASSWORD']) delete env[name];

function compose(...args) {
  return execFileSync('docker', ['compose', '--env-file', '.env', '-f', 'compose.yaml', ...args], {
    env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit']
  }).trim();
}

if (!existsSync('.env')) {
  const volumes = execFileSync('docker', ['volume', 'ls', '-q', '--filter', 'label=com.docker.compose.project=skribo'], {encoding:'utf8'});
  if (volumes.trim()) throw new Error('Znaleziono wolumeny Skribo. Przywróć poprzedni plik infra/postgres/.env.');
  const config = ['LOCAL','TEST'].map(name =>
    'SKRIBO_' + name + '_PASSWORD=' + randomBytes(24).toString('hex')
  );
  writeFileSync('.env', config.join('\n') + '\n', {flag:'wx', mode:0o600});
}

compose('config', '--quiet');
compose('up', '-d', '--wait', '--wait-timeout', '120');

for (const service of ['local', 'test']) {
  const database = compose('exec', '-T', service, 'sh', '-ec',
    'PGPASSWORD="$POSTGRES_PASSWORD" psql -h 127.0.0.1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Atc "SELECT current_database()"'
  );
  if (database !== 'skribo_' + service) throw new Error('Nieoczekiwana baza dla ' + service);
  console.log('PASS ' + database);
}
