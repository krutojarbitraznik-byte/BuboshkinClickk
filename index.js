const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const cookieParser = require('cookie-parser');
const crypto = require('crypto');
const { Telegraf } = require('telegraf');

const app = express();
const PORT = process.env.PORT || 3000; // Render сам дает порт

app.use(express.json());
app.use(cookieParser());
app.use(express.static('public'));

const db = new sqlite3.Database('buboshkin.db');

db.run(`CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    balance INTEGER DEFAULT 0,
    today_clicks INTEGER DEFAULT 0,
    cooldown_until INTEGER DEFAULT 0
)`);

// API маршруты
app.get('/api/auth', (req, res) => {
    let userId = req.cookies.user_id;
    if (!userId) {
        userId = crypto.randomBytes(16).toString('hex');
        res.cookie('user_id', userId, { maxAge: 30*24*60*60*1000 });
        db.run(`INSERT OR IGNORE INTO users (id) VALUES (?)`, [userId]);
    }
    res.json({ user_id: userId });
});

app.get('/api/user/:id', (req, res) => {
    db.get(`SELECT balance, today_clicks, cooldown_until FROM users WHERE id = ?`, [req.params.id], (err, row) => {
        res.json(row || { balance: 0, today_clicks: 0, cooldown_until: 0 });
    });
});

app.post('/api/click', (req, res) => {
    const { user_id } = req.body;
    const now = Date.now();
    db.get(`SELECT * FROM users WHERE id = ?`, [user_id], (err, user) => {
        if (!user) return res.json({ error: 'user not found' });
        if (user.cooldown_until > now) return res.json({ error: 'cooldown', cooldown_until: user.cooldown_until });
        
        let todayClicks = (user.today_clicks || 0) + 1;
        let newBalance = (user.balance || 0) + 1;
        let cooldownUntil = 0;
        let responseCooldown = false;
        
        if (todayClicks >= 1000) {
            cooldownUntil = now + 10000;
            responseCooldown = true;
        }
        
        db.run(`UPDATE users SET balance=?, today_clicks=?, cooldown_until=? WHERE id=?`, 
            [newBalance, todayClicks, cooldownUntil, user_id]);
        res.json({ success: true, new_balance: newBalance, today_clicks: todayClicks, cooldown: responseCooldown, cooldown_until: cooldownUntil });
    });
});

app.post('/api/logout', (req, res) => {
    res.clearCookie('user_id');
    res.json({ success: true });
});

// Telegram Bot
const BOT_TOKEN = '8404099875:AAGfB3cWqtIjnONLK_wBHQ-lfn8t1kqxA84';
const ADMIN_ID = '8435880144';
const bot = new Telegraf(BOT_TOKEN);

bot.start((ctx) => {
    const userId = ctx.from.id.toString();
    db.run(`INSERT OR IGNORE INTO users (id) VALUES (?)`, [userId]);
    ctx.reply(`🐿️ Добро пожаловать в Бубошкин Кликер! Играй тут: https://buboshkin-clicker.onrender.com`);
});

bot.command('base', (ctx) => {
    if (ctx.from.id.toString() !== ADMIN_ID) return ctx.reply('❌ Нет прав');
    db.all(`SELECT id, balance, today_clicks FROM users`, (err, rows) => {
        let text = '📊 БАЗА ПОЛЬЗОВАТЕЛЕЙ\n━━━━━━━━━━━━━━━━\n\n';
        rows.forEach(r => text += `🆔 ${r.id}\n💰 ${r.balance} монет\n🖱️ ${r.today_clicks} кликов\n━━━━━━━━━━━━━━━━\n`);
        if (text.length > 4000) text = text.slice(0, 3900) + '\n...';
        ctx.reply(text);
    });
});

bot.launch();
console.log('🤖 Telegram бот запущен');

app.listen(PORT, () => console.log(`✅ Сервер на порту ${PORT}`));