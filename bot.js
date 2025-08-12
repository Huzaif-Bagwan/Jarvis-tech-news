require('dotenv').config();
const TelegramBot = require('node-telegram-bot-api');
const axios = require('axios');

const {
    TELEGRAM_BOT_TOKEN,
    NEWS_API_KEY,
    ELEVENLABS_API_KEY,
    ELEVENLABS_VOICE_ID
} = process.env;

const bot = new TelegramBot(TELEGRAM_BOT_TOKEN, { polling: true });

// Store sent URLs to avoid repetition during session
const sentNews = new Set();

// Fetch Top 3 AI News
async function getTechNews() {
    const url = `https://newsapi.org/v2/top-headlines?category=technology&pageSize=20&apiKey=${NEWS_API_KEY}`;
    try {
        const resp = await axios.get(url);
        const articles = resp.data.articles;
        if (!articles || articles.length === 0) {
            return { fullText: 'No tech news found today.', headlinesOnly: '' };
        }

        // AI topics filter
        const aiKeywords = [
            'chatgpt', 'gpt-4', 'gpt-5', 'openai', 'generative ai',
            'large language model', 'llm', 'artificial intelligence',
            'ai model', 'ai research', 'deep learning', 'machine learning',
            'natural language processing', 'nlp', 'transformer model',
            'ai assistant', 'neural network', 'diffusion model',
            'ai application', 'ai breakthrough', 'conversational ai'
        ];
        // Filter articles for AI-related content

        const aiNews = articles.filter(a => {
            const content = (a.title + ' ' + (a.description || '')).toLowerCase();
            return aiKeywords.some(keyword => content.includes(keyword));
        });


        // Remove previously sent
        const newAiNews = aiNews.filter(a => !sentNews.has(a.url));

        if (newAiNews.length === 0) {
            return { fullText: 'No new AI tech news at the moment.', headlinesOnly: '' };
        }

        const top3 = newAiNews.slice(0, 3);
        let fullSummary = `📰 *Today's Top AI Tech News* 📰\n\n`;
        let headlineSummary = `Here are today's top AI news headlines:\n\n`;

        top3.forEach((a, idx) => {
            const title = a.title || "No title";
            const description = a.description || "";
            const date = a.publishedAt ? new Date(a.publishedAt).toLocaleDateString() : "";
            const link = a.url || "";

            // Text message
            fullSummary += `${idx + 1}️⃣ *${title}*\n${description}\n📅 ${date}\n🔗 ${link}\n\n`;

            // Headlines for audio
            headlineSummary += `${idx + 1}. ${title}.\n`;

            sentNews.add(a.url);
        });

        return { fullText: fullSummary.trim(), headlinesOnly: headlineSummary.trim() };

    } catch (err) {
        console.error(err.message);
        return { fullText: 'Sorry, could not fetch news right now.', headlinesOnly: '' };
    }
}

// ElevenLabs Text-to-Speech
async function textToSpeech(text) {
    try {
        const response = await axios.post(
            `https://api.elevenlabs.io/v1/text-to-speech/${ELEVENLABS_VOICE_ID}`,
            { text },
            {
                headers: {
                    accept: 'audio/mpeg',
                    'content-type': 'application/json',
                    'xi-api-key': ELEVENLABS_API_KEY,
                },
                responseType: 'arraybuffer'
            }
        );
        return response.data;
    } catch (err) {
        console.error('TTS error:', err.message);
        return null;
    }
}

// Bot listener
bot.on('message', async (msg) => {
    const chatId = msg.chat.id;
    const text = (msg.text || '').toLowerCase();

    if (text.includes("hey jarvis") && text.includes("news")) {
        bot.sendMessage(chatId, "Fetching the latest AI tech news for you... 📰");

        const news = await getTechNews();

        // Send AI news as formatted text
        await bot.sendMessage(chatId, news.fullText, { parse_mode: 'Markdown' });

        // If we have headlines for voice note
        if (news.headlinesOnly) {
            const audioBuffer = await textToSpeech(news.headlinesOnly);
            if (audioBuffer) {
                await bot.sendVoice(chatId, audioBuffer, {}, { filename: 'news.mp3' });
            } else {
                await bot.sendMessage(chatId, "Couldn't generate audio today.");
            }
        }
    }
});

console.log("Bot is ready and listening for 'Hey Jarvis what's the news today'...");
