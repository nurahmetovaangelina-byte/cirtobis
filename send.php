<?php
/**
 * send.php — обработчик формы сайта "СисАдмин"
 * Отправляет заявку:
 * 1) Email (через mail())
 * 2) Telegram (Телеграм) бот (sendMessage)
 * 3) Postback в Keitaro (Кейтаро) по subid
 * 4) Логи + validateAndLogLead()
 * 5) Редирект на thank-you.html
 */

ob_start();

// Подключаем файл проверки/логирования лидов
require_once __DIR__ . '/validate-lead.php';

// ===================== НАСТРОЙКИ =====================

// Куда отправлять email
$emailTo = 'finance@countrol.ru';

// Telegram (Телеграм): токен бота + chat_id
// bot token (токен бота) — у @BotFather
$telegramToken  = '7829334131:AAH9x9vQD4eeiPLWYCDVSSuePKm5Ee59ibM';
// chat_id (идентификатор чата). Для канала/группы часто -100...
$telegramChatId = '-1002807585422';

// Keitaro (Кейтаро) postback
$keitaroPostbackBase = 'https://loopel.online/034e80f/postback';
$defaultPayout = 0;

// ===================== ЛОГ-ФАЙЛЫ =====================
$formLogFile     = __DIR__ . '/form_log.txt';
$postbackLogFile = __DIR__ . '/postback_log.txt';
$telegramLogFile = __DIR__ . '/telegram_log.txt';

// Флаги успешности отправок
$emailOk = false;
$tgOk    = false;

// ===================== ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ =====================
function safe_write_log(string $file, string $text): void {
    // Создаём файл, если его нет
    if (!file_exists($file)) {
        @touch($file);
        @chmod($file, 0666);
    }
    @file_put_contents($file, $text, FILE_APPEND);
}

function clean(string $value): string {
    $value = trim($value);
    // чтобы не ломать логи/сообщения переносами строк
    $value = str_replace(["\r", "\n"], ' ', $value);
    return $value;
}

// ===================== ТОЛЬКО POST =====================
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    http_response_code(405);
    echo 'Method not allowed';
    exit;
}

// ===================== HONEYPOT (защита от ботов) =====================
// Если поле-ловушка заполнено — считаем отправку ботом и "тихо" завершаем.
$honeypot = clean((string)($_POST['middle_name'] ?? ''));
if ($honeypot !== '') {
    if (ob_get_level()) ob_end_clean();
    http_response_code(200);
    header('Content-Type: text/plain; charset=UTF-8');
    echo 'OK';
    exit;
}

// ===================== ЛОГИРУЕМ ВХОД =====================
safe_write_log($formLogFile, date('Y-m-d H:i:s') . ' | ' . json_encode($_POST, JSON_UNESCAPED_UNICODE) . "\n");

// ===================== subid =====================
$subid = $_POST['subid'] ?? ($_COOKIE['subid'] ?? '');
$subid = clean((string)$subid);
safe_write_log($formLogFile, "Источник subid: " . ($subid !== '' ? $subid : 'НЕ НАЙДЕН') . "\n");

// ===================== ПОЛЯ ФОРМЫ =====================
// Формы на сайте: часть только name+phone, часть name+email+phone+format. description нет.
$name        = clean((string)($_POST['name'] ?? ''));
$email       = clean((string)($_POST['email'] ?? ''));
$phone       = clean((string)($_POST['phone'] ?? ''));
$description = clean((string)($_POST['description'] ?? ''));
$format      = clean((string)($_POST['format'] ?? ''));
$formName    = clean((string)($_POST['form_name'] ?? ''));
$formId      = clean((string)($_POST['form_id'] ?? ''));
$pageUrl     = clean((string)($_POST['page'] ?? ''));

// Фоллбеки, если где-то забыли проставить
if ($formName === '' && $pageUrl !== '') $formName = $pageUrl;
if ($formId === '' && $formName !== '') $formId = $formName;
if ($formId === '' && $pageUrl !== '') $formId = $pageUrl;

// Обязательны только имя и телефон (есть во всех формах)
if ($name === '' || $phone === '') {
    http_response_code(400);
    echo 'Заполните все поля';
    exit;
}

// Если email передан — проверяем формат
if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    http_response_code(400);
    echo 'Некорректный Email';
    exit;
}

// Для писем/логов — плейсхолдеры при отсутствии полей
if ($description === '') $description = '—';
$emailDisplay = $email !== '' ? $email : '—';

// ===================== 1) EMAIL через mail() =====================
$subject = "📩 Новая заявка (ЦифроБизнес)";
$headers  = "From: noreply@yourdomain.com\r\n";
if ($email !== '') $headers .= "Reply-To: {$email}\r\n";
$headers .= "Content-Type: text/plain; charset=UTF-8\r\n";

$body =
    "Форма: " . ($formName !== '' ? $formName : '—') . "\n" .
    "Form ID: " . ($formId !== '' ? $formId : '—') . "\n" .
    "Имя: {$name}\n" .
    "Email: {$emailDisplay}\n" .
    "Телефон: {$phone}\n" .
    "Описание задачи: {$description}\n" .
    "SubID: " . ($subid !== '' ? $subid : '—') . "\n" .
    "Страница: " . ($pageUrl !== '' ? $pageUrl : '—') . "\n";

// Пытаемся отправить email и перехватываем ошибки
$emailError = null;

// Сохраняем текущие настройки ошибок
$oldErrorReporting = error_reporting(E_ALL);
$oldDisplayErrors  = ini_get('display_errors');
ini_set('display_errors', '0');

ob_start();
$emailOk = @mail($emailTo, $subject, $body, $headers);
$output = ob_get_clean();

// Восстанавливаем настройки
error_reporting($oldErrorReporting);
ini_set('display_errors', $oldDisplayErrors);

// Проверяем последнюю ошибку PHP
$lastError = error_get_last();
if (is_array($lastError) && !empty($lastError['message'])) {
    $msg = (string)$lastError['message'];
    if (
        stripos($msg, 'mail') !== false ||
        stripos($msg, 'SMTP') !== false ||
        stripos($msg, 'PHPMailer') !== false ||
        stripos($msg, 'stream_select') !== false ||
        stripos($msg, 'FD_SETSIZE') !== false
    ) {
        $emailError = $msg;
    }
}

// Если был вывод ошибок
if (!empty($output)) {
    $emailError = trim($output);
}

// Логируем ошибку email, если есть
if (!$emailOk || $emailError) {
    $err = trim((string)($emailError ?: 'Unknown email error'));
    if ($err !== '') {
        // logEmailError определён в validate-lead.php :contentReference[oaicite:5]{index=5}
        logEmailError($err);
    }
}

// ===================== 2) TELEGRAM (Телеграм) =====================
if (!empty($telegramToken) && !empty($telegramChatId)) {

    $tgMessage =
        "🔥 Новая заявка с сайта ЦифроБизнес\n\n" .
        "🧾 Форма: " . ($formName !== '' ? $formName : '—') . "\n" .
        "🏷️ Form ID: " . ($formId !== '' ? $formId : '—') . "\n" .
        "👤 Имя: {$name}\n" .
        "📞 Телефон: {$phone}\n" .
        "📧 Email: {$emailDisplay}\n" .
        "📝 Описание: {$description}\n" .
        "🆔 SubID: " . ($subid !== '' ? $subid : '—') . "\n" .
        "🌐 Страница: " . ($pageUrl !== '' ? $pageUrl : '—');

    $tgApiUrl = "https://api.telegram.org/bot{$telegramToken}/sendMessage";

    $payload = [
        'chat_id' => $telegramChatId,
        'text'    => $tgMessage,
        'disable_web_page_preview' => true,
    ];

    $tgCurl = curl_init($tgApiUrl);

    curl_setopt_array($tgCurl, [
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => http_build_query($payload),
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 10,
        CURLOPT_CONNECTTIMEOUT => 5,
        // SSL/TLS (шифрование соединения) — оставляем включённым
        CURLOPT_SSL_VERIFYPEER => true,
        CURLOPT_SSL_VERIFYHOST => 2
    ]);

    $response = curl_exec($tgCurl);
    $httpCode = (int)curl_getinfo($tgCurl, CURLINFO_HTTP_CODE);
    $error    = curl_error($tgCurl);

    // Определяем успех
    $tgOk = false;
    $responseData = null;

    if ($response !== false && $error === '') {
        $responseData = json_decode($response, true);
        if (is_array($responseData) && isset($responseData['ok']) && $responseData['ok'] === true) {
            $tgOk = true;
        }
    }

    // Детальное логирование Telegram для диагностики
    $logData = date('Y-m-d H:i:s')
        . "\nURL: {$tgApiUrl}"
        . "\nToken: " . substr($telegramToken, 0, 10) . "..."
        . "\nChat ID: {$telegramChatId}"
        . "\nHTTP Code: {$httpCode}"
        . "\nОтвет: " . ($response !== false ? $response : 'пусто')
        . "\nОшибка: " . ($error !== '' ? $error : 'нет')
        . "\nУспешно: " . ($tgOk ? 'да' : 'нет');

    if ($response !== false && !$tgOk && $responseData !== null) {
        $logData .= "\nДетали ответа: " . json_encode($responseData, JSON_UNESCAPED_UNICODE);
    }

    $logData .= "\n\n";

    safe_write_log($telegramLogFile, $logData);

    curl_close($tgCurl);
}

// ===================== 3) POSTBACK в Keitaro (Кейтаро) =====================
if ($subid !== '') {
    $status = 'lead';
    $payout = $defaultPayout;

    $postbackParams = [
        'subid'  => $subid,
        'status' => $status,
        'payout' => $payout
    ];

    $postbackUrl = $keitaroPostbackBase . '?' . http_build_query($postbackParams);

    $ch = curl_init($postbackUrl);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 3,
        CURLOPT_CONNECTTIMEOUT => 2
    ]);

    $pbResponse = curl_exec($ch);
    $pbError = curl_error($ch);
    curl_close($ch);

    safe_write_log(
        $postbackLogFile,
        date('Y-m-d H:i:s') . "\nURL: {$postbackUrl}\nОтвет: " . ($pbResponse ?: 'нет ответа') . "\nОшибка: " . ($pbError ?: 'нет') . "\n\n"
    );
}

// ===================== 4) ЛОГ ЛИДА (validate-lead.php) =====================
// validateAndLogLead определён в validate-lead.php :contentReference[oaicite:6]{index=6}
validateAndLogLead($name, $phone, $emailOk, $tgOk);

// ===================== 5) РЕДИРЕКТ на thank-you.html =====================
if (ob_get_level()) ob_end_clean();
header('Location: thank-you.html?lead=1', true, 302);
exit;
?>
