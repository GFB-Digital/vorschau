<?php
// Schickt das Anfrageformular per E-Mail an die Vermieter. Speichert nichts auf dem Server.
declare(strict_types=1);

const EMPFAENGER = 'buchungsanfrage@bolay-borkum.de';
const ABSENDER = 'buchungsanfrage@bolay-borkum.de'; // muss zur eigenen Domain gehören, sonst landet die Mail im Spam
const MINDESTNAECHTE = 7;

mb_internal_encoding('UTF-8');

function antwort(int $status, bool $ok, string $text): never
{
    http_response_code($status);
    header('X-Robots-Tag: noindex');
    header('Cache-Control: no-store');
    if (str_contains($_SERVER['HTTP_ACCEPT'] ?? '', 'application/json')) {
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode($ok ? ['ok' => true] : ['ok' => false, 'fehler' => $text], JSON_UNESCAPED_UNICODE);
    } else { // Browser ohne JavaScript
        header('Content-Type: text/html; charset=utf-8');
        $titel = $ok ? 'Anfrage verschickt' : 'Bitte prüfen';
        $text = htmlspecialchars($text);
        echo "<!doctype html><html lang=\"de\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width\"><title>$titel</title>"
            . "<link rel=\"stylesheet\" href=\"css/style.css\"><main class=\"huelle titel\"><h1>$titel</h1><p class=\"einleitung\">$text</p>"
            . '<p><a href="kontakt">Zurück zur Anfrage</a></p></main></html>';
    }
    exit;
}

// Einzeilige Angabe: Steuerzeichen raus (verhindert eingeschleuste Mail-Kopfzeilen), Länge begrenzen.
function zeile(string $name, int $max): string
{
    $wert = $_POST[$name] ?? '';
    $wert = is_string($wert) ? mb_scrub($wert) : '';
    return mb_substr(trim((string) preg_replace('/[\x00-\x1F\x7F]+/', ' ', $wert)), 0, $max);
}

function tag(string $wert): ?DateTimeImmutable
{
    $d = DateTimeImmutable::createFromFormat('!Y-m-d', $wert);
    return $d && $d->format('Y-m-d') === $wert ? $d : null;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Location: kontakt', true, 303);
    exit;
}

const DANKE = 'Danke, Ihre Anfrage ist verschickt. Wir melden uns bei Ihnen.';
if (zeile('webseite', 200) !== '') { // Falle für Spam-Programme, Menschen sehen dieses Feld nicht
    antwort(200, true, DANKE);
}

$vorname = zeile('vorname', 80);
$nachname = zeile('nachname', 80);
$email = zeile('email', 160);
$telefon = zeile('telefon', 40);
$personen = (int) zeile('personen', 2);
$an = tag(zeile('anreise', 10));
$ab = tag(zeile('abreise', 10));
$nachricht = is_string($_POST['nachricht'] ?? '') ? mb_scrub($_POST['nachricht'] ?? '') : '';
$nachricht = mb_substr(trim((string) preg_replace('/[^\P{C}\n\t]+/u', '', $nachricht)), 0, 4000);

if ($vorname === '' || $nachname === '') {
    antwort(422, false, 'Bitte geben Sie Vor- und Nachnamen an.');
}
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    antwort(422, false, 'Bitte prüfen Sie Ihre E-Mail-Adresse.');
}
if (!$an || !$ab || $an < new DateTimeImmutable('yesterday') || $ab <= $an) {
    antwort(422, false, 'Bitte prüfen Sie An- und Abreise.');
}
$naechte = $an->diff($ab)->days;
if ($naechte < MINDESTNAECHTE) {
    antwort(422, false, 'Der Mindestaufenthalt beträgt ' . MINDESTNAECHTE . ' Nächte.');
}
if ($personen < 1 || $personen > 4) {
    antwort(422, false, 'Das Haus ist für bis zu 4 Personen.');
}

$betreff = "Anfrage {$an->format('d.m.')} bis {$ab->format('d.m.Y')}: $vorname $nachname";
$text = implode("\r\n", [
    'Neue Buchungsanfrage über bolay-borkum.de',
    '',
    "Name:      $vorname $nachname",
    "E-Mail:    $email",
    'Telefon:   ' . ($telefon ?: 'nicht angegeben'),
    "Anreise:   {$an->format('d.m.Y')}",
    "Abreise:   {$ab->format('d.m.Y')} ($naechte Nächte)",
    "Personen:  $personen",
    '',
    'Nachricht:',
    str_replace("\n", "\r\n", $nachricht) ?: 'keine',
    '',
    'Auf diese E-Mail können Sie direkt antworten, die Antwort geht an den Gast.',
]);
$kopf = [
    'From' => 'Website Ferienhaus Thiele <' . ABSENDER . '>',
    'Reply-To' => $email,
    'MIME-Version' => '1.0',
    'Content-Type' => 'text/plain; charset=UTF-8',
    'Content-Transfer-Encoding' => 'base64',
];

$ok = mail(EMPFAENGER, mb_encode_mimeheader($betreff, 'UTF-8', 'B'), chunk_split(base64_encode($text)), $kopf, '-f' . ABSENDER);
if (!$ok) {
    error_log('anfrage.php: mail() ist fehlgeschlagen');
    antwort(500, false, 'Die Anfrage konnte gerade nicht verschickt werden. Bitte schreiben Sie an ' . EMPFAENGER . '.');
}
antwort(200, true, DANKE);
