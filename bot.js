const { Telegraf } = require('telegraf');
const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');

const BOT_TOKEN = '8404099875:AAGfB3cWqtIjnONLK_wBHQ-lfn8t1kqxA84';
const ADMIN_ID = 8435880144; // твой ID

const bot = new Telegraf(BOT_TOKEN);
const db = new sqlite3.Database('buboshkin.db');

bot.start((ctx) => {
    const userId = ctx.from.id.toString();
    // Регистрация пользователя в базе (если нет)
    db.run(`INSERT OR IGNORE INTO users (id, balance, today_clicks) VALUES (?, 0, 0)`, [userId]);
    ctx.reply('🐿️ Добро пожаловать в Бубошкин Кликер! Теперь можешь зайти на сайт и играть.\nСайт: https://твой-username.github.io/clicker');
});

// Команда /base - выгрузить базу (только для админа)
bot.command('base', async (ctx) => {
    if(ctx.from.id.toString() !== ADMIN_ID.toString()) {
        return ctx.reply('❌ У вас нет прав администратора.');
    }
    
    db.all(`SELECT id, balance, today_clicks, datetime(last_click_date) as last_click FROM users`, async (err, rows) => {
        if(err) return ctx.reply('Ошибка базы');
        
        let content = "📊 База пользователей Бубошкин Коин\n\n";
        content += "ID | Баланс | Кликов сегодня | Последний клик\n";
        content += "----------------------------------------\n";
        rows.forEach(row => {
            content += `${row.id} | ${row.balance} | ${row.today_clicks} | ${row.last_click || 'никогда'}\n`;
        });
        
        const filename = `backup_${Date.now()}.txt`;
        fs.writeFileSync(filename, content);
        await ctx.replyWithDocument({ source: filename });
        fs.unlinkSync(filename);
    });
});

bot.launch();
console.log('🤖 Бот запущен');