<?php
/**
 * Валидация/логирование лидов и ошибок email для send.php
 */

$emailErrorLogFile = __DIR__ . '/email_error_log.txt';
$leadLogFile       = __DIR__ . '/lead_log.txt';

function logEmailError(string $err): void {
    global $emailErrorLogFile;
    if ($err === '') return;
    if (!file_exists($emailErrorLogFile)) {
        @touch($emailErrorLogFile);
        @chmod($emailErrorLogFile, 0666);
    }
    @file_put_contents(
        $emailErrorLogFile,
        date('Y-m-d H:i:s') . ' | ' . $err . "\n",
        FILE_APPEND
    );
}

function validateAndLogLead(string $name, string $phone, bool $emailOk, bool $tgOk): void {
    global $leadLogFile;
    if (!file_exists($leadLogFile)) {
        @touch($leadLogFile);
        @chmod($leadLogFile, 0666);
    }
    $line = date('Y-m-d H:i:s') . ' | '
        . 'name=' . $name . ' | phone=' . $phone . ' | '
        . 'email=' . ($emailOk ? 'ok' : 'fail') . ' | tg=' . ($tgOk ? 'ok' : 'fail') . "\n";
    @file_put_contents($leadLogFile, $line, FILE_APPEND);
}
