const express = require('express');
const path = require('path');
const dotenv = require('dotenv');
const { Mistral } = require('@mistralai/mistralai');

// .env dosyasını oku
dotenv.config();

const app = express();
const port = process.env.PORT || 3000;

app.use(express.json({ limit: '50mb' }));

// ÖNEMLİ: Statik dosyaları (index.html, resimler vb.) servis et
app.use(express.static(__dirname));

const apiKey = process.env.MISTRAL_API_KEY;
const client = new Mistral({ apiKey: apiKey });

app.post('/api/chat', async (req, res) => {
    const { messages } = req.body;

    if (!messages || !Array.isArray(messages)) {
        return res.status(400).json({ error: "Geçersiz mesaj formatı." });
    }

    try {
        const chatResponse = await client.chat.complete({
            model: "mistral-large-latest",
            messages: messages.map(msg => ({
                role: msg.role, 
                content: msg.content
            })),
            temperature: 0.7
        });

        if (chatResponse.choices && chatResponse.choices.length > 0) {
            const botResponseText = chatResponse.choices[0].message.content;
            res.json({ response: botResponseText });
        } else {
            throw new Error("API'den boş yanıt döndü.");
        }

    } catch (error) {
        console.error("Mistral API Hatası:", error);
        res.status(500).json({ error: "Yapay zeka yanıt veremedi: " + error.message });
    }
});

// Ana sayfa olarak index.html'i gönder
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(port, () => {
    console.log(`🚀 Sunucu hazır: http://localhost:${port}`);
});