'use strict';

// Имитация сервиса email-уведомлений (nodemailer не требуется).

function now() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

async function sendWelcomeEmail(email, name) {
  console.log(`[${now()}] [SERVICE] Email отправлен: ${email} (приветствие для ${name || 'пользователя'})`);
  return { to: email, subject: 'Добро пожаловать', sent: true };
}

async function sendDeleteNotification(email) {
  console.log(`[${now()}] [SERVICE] Email отправлен: ${email} (уведомление об удалении)`);
  return { to: email, subject: 'Аккаунт удалён', sent: true };
}

module.exports = { sendWelcomeEmail, sendDeleteNotification };
